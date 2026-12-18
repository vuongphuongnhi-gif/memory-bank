/**
 * The "memory" of the Memory Bank: pure functions that look at past cases
 * and decide what to show on the case in front of you.
 * No React here, so all of it is unit-tested in memory.test.ts.
 */
import type { Case, Data, Lesson, Note, Ticket } from "./types";
import { FUND_NUMBERS, PARTS, SCOPING_LESSON_PART, TYPE_STAGE, daysBetween, firstName, fmtDate, splitFundName, toIso, today } from "./stages";

export const isActive = (d: Data, name: string) => d.staff[name] === "Active";
export const activeStaff = (d: Data) => Object.keys(d.staff).filter((n) => isActive(d, n));
export const ticketStage = (t: Ticket) => TYPE_STAGE[t.type] ?? t.stage ?? 1;
export const ticketsOf = (d: Data, caseId: string) => d.tickets.filter((t) => t.case === caseId);
export const getCase = (d: Data, id: string) => d.cases.find((c) => c.id === id);

/** Who outside the team drives a stage: the law firm until counsel review, then the fund admin. */
export const partyFor = (c: Pick<Case, "law" | "admin">, stage: number) => (stage >= 4 ? c.admin : c.law);

/** Which part of the stage checklist a ticket belongs to. */
export function partOf(t: Ticket): string {
  if (t.part) return t.part;
  if (ticketStage(t) > 1) return t.doc;
  if (/first .*vehicle for|domicile/i.test(t.title)) return "dom";
  if (/vehicle|quote|timeline/i.test(t.title)) return "veh";
  return "time";
}

/** Tickets that record a fix done up front are good practice, not problems. */
export const isProblem = (t: Ticket) => !/^(Pre-filled|Applied)/i.test(t.title);

const casesBefore = (d: Data, c: Case) => d.cases.filter((x) => x.id !== c.id && x.opened <= c.opened);
export const pastFundsOf = (d: Data, c: Case) => casesBefore(d, c).filter((x) => x.client === c.client);

export function newDomiciles(d: Data, c: Case): string[] {
  const past = pastFundsOf(d, c);
  if (!past.length) return [];
  const seen = new Set(past.flatMap((x) => x.dom));
  return c.dom.filter((x) => !seen.has(x));
}

/** How alike two cases are: law firm counts most, then fund admin, client, then fund type, shared domiciles and structure. */
export function similarity(a: Case, b: Case): number {
  return (
    (a.law === b.law ? 3 : 0) +
    (a.admin === b.admin ? 2 : 0) +
    (a.client === b.client ? 2 : 0) +
    (a.ftype && a.ftype === b.ftype ? 1 : 0) +
    a.dom.filter((x) => b.dom.includes(x)).length +
    (a.struct === b.struct ? 1 : 0)
  );
}

/** Closed cases most like this one (up to 10). Falls back to the 5 closest if few are really alike. */
export function similarCases(d: Data, c: Case): Case[] {
  const ranked = d.cases
    .filter((x) => x.id !== c.id && x.stage === 6)
    .map((x) => ({ x, s: similarity(c, x) }))
    .sort((a, b) => b.s - a.s || b.x.opened.localeCompare(a.x.opened));
  const good = ranked.filter((r) => r.s >= 3).slice(0, 10);
  return (good.length >= 3 ? good : ranked.slice(0, 5)).map((r) => r.x);
}

/** At counsel review only cases with the same law firm count: that stage is about how the firm reviews. */
export const similarForStage = (similar: Case[], c: Case, stage: number) => (stage === 3 ? similar.filter((x) => x.law === c.law) : similar);

/** For one part of one stage: which similar cases had a problem there, and what the problems were. */
export function problemsAt(d: Data, similar: Case[], stage: number, part: string) {
  return similar
    .map((x) => ({ case: x, tickets: ticketsOf(d, x.id).filter((t) => ticketStage(t) === stage && partOf(t) === part && isProblem(t)) }))
    .filter((h) => h.tickets.length);
}

/** Lessons from the Memory Bank sheet that apply to this case. */
export function lessonsFor(d: Data, c: Case): Lesson[] {
  return d.lessons.filter((l) => {
    if (l.status === "Replaced") return false;
    if (l.law !== "Any" && l.law !== c.law) return false;
    if (l.admin !== "Any" && l.admin !== c.admin) return false;
    if (l.dom !== "Any" && !c.dom.includes(l.dom)) return false;
    switch (l.extra) {
      case "veh":
        return c.veh >= 2;
      case "newdom":
        return newDomiciles(d, c).length > 0;
      case "repeat":
        return pastFundsOf(d, c).length > 0;
      case "samefirm":
        return casesBefore(d, c).some((x) => x.law === c.law);
      default:
        return true;
    }
  });
}

export const lessonPart = (l: Lesson) => (l.stage === 1 ? SCOPING_LESSON_PART[l.extra] ?? "side" : l.doc);

/** A sticky note as the screen shows it, whatever it came from. */
export interface Sticky {
  id: string;
  kind: "lesson" | "learned" | "tip" | "advice";
  label: string; // shown on the note's tag, e.g. "Linh's tip", "Sara's fix", "Team lesson"
  title: string;
  body: string;
  meta: string;
  sources: string[]; // case ids the note came from, so anyone can check it
  author?: string;
  confirmable: boolean; // a person can confirm it is still true
  date: string; // YYYY-MM-DD the note was last known to be true (made, fixed or confirmed in the sheet)
  code?: string; // internal id (NG-01, T-1152), kept out of the text and shown on hover
}

const caseIds = (s: string) => s.match(/C-\d+/g) ?? [];
const possessive = (name: string) => `${firstName(name)}'s`;

/** Everything to stick on one part of one stage of a case. */
export function stickiesFor(d: Data, c: Case, stage: number, part: string): Sticky[] {
  const out: Sticky[] = firstTimeAdvice(d, c, stage, part);
  for (const l of lessonsFor(d, c))
    if (l.stage === stage && lessonPart(l) === part)
      out.push({
        id: l.id,
        kind: "lesson",
        label: "Team lesson",
        title: l.text,
        body: l.why,
        meta: `Confirmed by ${l.by}, ${l.when}${l.status === "Check before use" ? " · check before use" : ""}`,
        sources: caseIds(l.src),
        confirmable: true,
        date: toIso(l.when),
        code: l.id,
      });
  // fixes saved as lessons on cases with the same law firm (or fund admin, from stage 4)
  for (const t of d.tickets) {
    if (!t.lesson || t.status !== "Resolved" || t.case === c.id || ticketStage(t) !== stage || partOf(t) !== part) continue;
    const tc = getCase(d, t.case);
    const who = t.resolvedBy ?? t.to ?? t.by;
    if (tc && partyFor(tc, stage) === partyFor(c, stage))
      out.push({ id: t.id, kind: "learned", label: `${possessive(who)} fix`, title: t.title, body: `What worked: ${t.fix}`, meta: `Fixed ${fmtDate(t.closed ?? t.updated ?? t.opened)}`, sources: [t.case], author: who, confirmable: true, date: t.closed ?? t.updated ?? t.opened, code: t.id });
  }
  // tips: this case's own, plus shared tips from similar cases
  for (const n of d.notes) {
    if (n.stage !== stage || n.part !== part) continue;
    const nc = getCase(d, n.case);
    const shared = n.case !== c.id && n.share && nc && partyFor(nc, stage) === partyFor(c, stage);
    if (n.case === c.id || shared)
      out.push({
        id: n.id,
        kind: "tip",
        label: `${possessive(n.by)} tip`,
        title: n.text,
        body: "",
        meta: `${fmtDate(n.at)}${n.case === c.id ? (n.share ? " · shared with similar cases" : " · this case only") : ""}`,
        sources: n.case === c.id ? [] : [n.case],
        author: n.by,
        confirmable: n.case !== c.id,
        date: n.at,
      });
  }
  return out;
}

/** Is anything about this case new to the team? */
export function newness(d: Data, c: Case) {
  const past = casesBefore(d, c);
  return {
    law: !past.some((p) => p.law === c.law),
    admin: !past.some((p) => p.admin === c.admin),
    doms: c.dom.filter((x) => !past.some((p) => p.dom.includes(x))),
    ftype: !!c.ftype && !past.some((p) => p.ftype === c.ftype),
  };
}

/**
 * Where the team has no memory, say what to do first. Each item comes from what went wrong with
 * other firms, admins and domiciles in the past, turned into a question to ask the new party up front.
 */
export function firstTimeAdvice(d: Data, c: Case, stage: number, part: string): Sticky[] {
  const n = newness(d, c);
  const out: Sticky[] = [];
  const add = (key: string, title: string, body: string) =>
    out.push({ id: `advice-${key}`, kind: "advice", label: "No memory: start here", title, body, meta: "General advice for a first time", sources: [], confirmable: false, date: today() });
  if (n.law) {
    if (stage === 1 && part === "law") add("law1", `Ask ${c.law} for their comments from a recent subscription review`, "There is no history with this firm. Their past comments are the fastest way to learn what they will ask for.");
    if (stage === 2 && part === "Subscription agreement") add("law2", `Agree signature pages and section order with ${c.law} before building`, "These were the most common counsel comments from other firms (signature pages on 6 cases, section order on 5).");
    if (stage === 3 && part === "Subscription agreement") add("law3", "Plan an extra review round", "With a new firm there are no known comments to fix up front, so expect at least two rounds.");
    if (stage === 3 && part === "Investor questionnaire") add("law4", "Use the LPA's defined terms word for word", "Counsel at other firms rejected paraphrased help text.");
  }
  if (n.admin) {
    if (stage === 2 && part === "AML checklist") add("adm1", `Ask ${c.admin} for their AML checklist and owner-document rules`, "Owner documents were chased on 14 past cases until the list was sent with the invite.");
    if (stage === 4 && part === "Tax forms") add("adm2", `Confirm which tax forms ${c.admin} needs`, "W-8, W-9, CRS and FATCA rules differ by fund admin, and tax forms were often sent back on past cases.");
    if (stage === 4 && part === "AML checklist") add("adm3", `Agree how ${c.admin} handles screening matches`, "A sanctions-list name match held one past closing for four days.");
    if (stage === 5 && part === "Export file") add("adm4", `Ask ${c.admin} for a sample import file before exporting`, "Three fund admins rejected a first file: Northstar for a missing column, Meridian for investor type codes, Atlas for date format.");
  }
  for (const dom of n.doms) {
    if (stage === 1 && part === "dom") add(`dom1-${dom}`, `Get the ${dom} AML and local form requirements at kickoff`, "First vehicles in a new domicile ran 3 to 6 days over quote.");
    if (stage === 2 && part === "AML checklist") add(`dom2-${dom}`, `Add ${dom}'s owner-document rules to the checklist`, "Each domicile has its own owner register rules, for example the RBE extract in Luxembourg.");
  }
  if (n.ftype && stage === 2 && part === "Investor questionnaire")
    add("ft1", `First ${c.ftype.toLowerCase()} fund: check which investor types it will attract`, "A new asset class can bring new investor types, which changes the questionnaire and the tax forms.");
  return out;
}

/** Across every closed case: how often this part went wrong, and the most common problems with what fixed them. */
export function baseRate(d: Data, stage: number, part: string) {
  const closed = d.cases.filter((x) => x.stage === 6);
  const hits = problemsAt(d, closed, stage, part);
  const byTitle = new Map<string, { title: string; fix: string; n: number; cases: string[] }>();
  for (const h of hits)
    for (const t of h.tickets) {
      const e = byTitle.get(t.title) ?? { title: t.title, fix: t.fix, n: 0, cases: [] };
      e.n += 1;
      e.cases.push(h.case.id);
      if (!e.fix && t.fix) e.fix = t.fix;
      byTitle.set(t.title, e);
    }
  return { hits: hits.length, of: closed.length, top: [...byTitle.values()].sort((a, b) => b.n - a.n).slice(0, 3) };
}

/** True when at least 3 past cases really are alike; otherwise the "similar" list is only the nearest few. */
export const hasCloseMatches = (d: Data, c: Case) => d.cases.filter((x) => x.id !== c.id && x.stage === 6 && similarity(c, x) >= 3).length >= 3;

/** Red flags where the team has no memory at all. */
export function noMemoryFlags(d: Data, c: Case, stage: number, part: string): string[] {
  const past = casesBefore(d, c);
  const f: string[] = [];
  if (stage === 1 && part === "dom") for (const x of c.dom) if (!past.some((p) => p.dom.includes(x))) f.push(`No memory: first ${x} vehicle on any case.`);
  if (stage === 1 && part === "law" && !past.some((p) => p.law === c.law)) f.push(`No memory: first case with ${c.law}. Plan an extra review round.`);
  if (stage === 3 && part === "Subscription agreement" && !past.some((p) => p.law === c.law)) f.push(`No memory: nobody has had ${c.law} review a form before.`);
  if (((stage === 4 && part === "AML checklist") || stage === 5) && !past.some((p) => p.admin === c.admin))
    f.push(`No memory: first case with ${c.admin}. Ask for their rules early.`);
  return f;
}

/** Short list of what is new on this case compared with everything before it. */
export function whatsNew(d: Data, c: Case, opts: { closed?: boolean } = {}): string[] {
  const past = casesBefore(d, c);
  const out: string[] = [];
  if (!past.some((p) => p.law === c.law)) out.push(`First case with ${c.law}`);
  if (!past.some((p) => p.admin === c.admin)) out.push(`First case with ${c.admin}`);
  for (const x of c.dom) if (!past.some((p) => p.dom.includes(x))) out.push(`First ${x} vehicle on any case`);
  for (const x of newDomiciles(d, c)) out.push(`First ${x} vehicle for ${c.client}`);
  const pf = pastFundsOf(d, c);
  if (c.ftype && !past.some((p) => p.ftype === c.ftype)) out.push(`First ${c.ftype.toLowerCase()} fund on any case`);
  else if (c.ftype && pf.length && !pf.some((p) => p.ftype === c.ftype)) out.push(`First ${c.ftype.toLowerCase()} fund for ${c.client}`);
  if (pf.length) {
    const most = Math.max(...pf.map((x) => x.veh));
    if (c.veh > most) out.push(`More vehicles than ${c.client}'s last fund (${c.veh} vs ${most})`);
  }
  if (!opts.closed && !isActive(d, c.owner)) out.push(`Owner ${c.owner} has left`);
  return out;
}

/** Routing for a new case: most past cases with this law firm (x2) and fund admin, then fewest open cases. */
export function routeCase(d: Data, c: Pick<Case, "law" | "admin">): { to: string; why: string } {
  const ranked = activeStaff(d)
    .map((n) => {
      const mine = d.cases.filter((x) => x.owner === n);
      return { n, law: mine.filter((x) => x.law === c.law).length, adm: mine.filter((x) => x.admin === c.admin).length, load: mine.filter((x) => x.stage < 6).length };
    })
    .sort((a, b) => b.law * 2 + b.adm - (a.law * 2 + a.adm) || a.load - b.load || a.n.localeCompare(b.n));
  const r = ranked[0];
  return {
    to: r.n,
    why: r.law + r.adm ? `${r.law} past case${r.law === 1 ? "" : "s"} with ${c.law}, ${r.adm} with ${c.admin}` : "nobody has worked with them yet; fewest open cases",
  };
}

/** Routing for a new ticket: the case owner; if they have left, whoever fixed most problems with that party at that stage. */
export function routeTicket(d: Data, c: Case, stage: number): { to: string; why: string } {
  if (isActive(d, c.owner)) return { to: c.owner, why: "case owner" };
  const party = partyFor(c, stage);
  const count: Record<string, number> = {};
  for (const t of d.tickets) {
    const tc = getCase(d, t.case);
    if (tc && ticketStage(t) === stage && partyFor(tc, stage) === party && isActive(d, t.by)) count[t.by] = (count[t.by] ?? 0) + 1;
  }
  const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  const to = top ? top[0] : activeStaff(d)[0];
  return { to, why: `${c.owner} has left; ${to} has handled ${top ? top[1] : 0} ${party} tickets like this` };
}

const STOP = new Set("with from that this have their they were than when what which into each about after before investors investor case".split(" "));
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9-]{4,}/g) ?? []).filter((w) => !STOP.has(w)));

/** Past fixed tickets that look like the one being written. */
export function similarTickets(d: Data, c: Case, stage: number, text: string, limit = 3): Ticket[] {
  const w = words(text);
  if (!w.size) return [];
  return d.tickets
    .filter((t) => t.case !== c.id && t.status === "Resolved" && t.fix && ticketStage(t) === stage)
    .map((t) => {
      let s = 0;
      for (const x of words(t.title + " " + t.what)) if (w.has(x)) s += 2;
      const tc = getCase(d, t.case);
      if (tc && partyFor(tc, stage) === partyFor(c, stage)) s += 2;
      return { t, s };
    })
    .filter((r) => r.s >= 4)
    .sort((a, b) => b.s - a.s || b.t.opened.localeCompare(a.t.opened))
    .slice(0, limit)
    .map((r) => r.t);
}

export const lastActivity = (d: Data, t: Ticket) =>
  [t.opened, t.updated ?? "", ...d.emails.filter((e) => e.ticket === t.id).map((e) => e.date)].filter(Boolean).sort().pop() ?? t.opened;
export const quietDays = (d: Data, t: Ticket) => (t.status === "Open" ? daysBetween(lastActivity(d, t), today()) : 0);

/** Next id in a series such as T-1128 -> T-1129. */
export function nextId(ids: string[], prefix: string): string {
  const n = Math.max(0, ...ids.map((x) => Number(x.replace(/\D/g, "")) || 0));
  return prefix + (n + 1);
}

/** Context values for the checklist rows (client's past funds, how long similar cases took). */
export function partContext(d: Data, c: Case, similar: Case[]) {
  return {
    pastFunds: pastFundsOf(d, c).map((x) => x.id),
    similarDays: similar.slice(0, 5).map((x) => x.days ?? 0).filter(Boolean),
  };
}

/** For each stage, the part that went wrong most often on similar cases. */
export function hotspots(d: Data, c: Case) {
  const sim = similarCases(d, c);
  return [1, 2, 3, 4, 5].map((stage) => {
    const s = similarForStage(sim, c, stage);
    const rows = PARTS[stage].map((p) => ({ part: p, hits: problemsAt(d, s, stage, p.key).length }));
    const top = rows.sort((a, b) => b.hits - a.hits)[0];
    return { stage, label: top && top.hits ? top.part.label : null, hits: top?.hits ?? 0, of: s.length };
  });
}

/** For a client's next fund in a series, the number after the highest one used so far (Fund III -> IV). */
export function nextFundNumber(d: Data, client: string, series: string): string {
  const used = d.cases
    .filter((c) => c.client === client)
    .map((c) => splitFundName(c.fund))
    .filter((f) => f.series.toLowerCase() === series.trim().toLowerCase() && f.number)
    .map((f) => FUND_NUMBERS.indexOf(f.number));
  return used.length ? FUND_NUMBERS[Math.min(Math.max(...used) + 1, FUND_NUMBERS.length - 1)] : "I";
}

/** The fund series and type this client used most recently, to pre-fill a new case. */
export function clientDefaults(d: Data, client: string): { series: string; ftype: string } | null {
  const last = d.cases.filter((c) => c.client === client).sort((a, b) => b.opened.localeCompare(a.opened))[0];
  return last ? { series: splitFundName(last.fund).series, ftype: last.ftype } : null;
}

/** A note needs a person to say it is still true when nobody has done so for about six months. */
export const CONFIRM_AFTER_DAYS = 180;
export function needsConfirm(s: Sticky, confirms: Data["confirms"], now = today()): boolean {
  if (!s.confirmable) return false;
  const last = [s.date, confirms[s.id]?.at].filter(Boolean).sort().pop();
  return !last || daysBetween(last, now) > CONFIRM_AFTER_DAYS;
}

export type PartLevel = "risk" | "watch" | "safe";

/**
 * Everything the screen needs for one part: how often it went wrong on similar cases, the notes,
 * any "no memory" flags (dropped when a note already says what to do), the all-cases rate when the
 * similar cases are thin, and how loud the part should look:
 * risk = an open problem on this case, or it went wrong on 30% or more of similar cases, or the team has no memory of it;
 * watch = something to read; safe = nothing went wrong and there is nothing to read.
 */
export function partInfo(d: Data, c: Case, stage: number, part: string, similar: Case[], weak: boolean) {
  const hits = problemsAt(d, similar, stage, part);
  const ratio = similar.length ? hits.length / similar.length : 0;
  const stickies = stickiesFor(d, c, stage, part);
  const advice = stickies.some((x) => x.kind === "advice");
  const flags = advice ? [] : noMemoryFlags(d, c, stage, part);
  const thin = weak || !similar.length || flags.length > 0 || advice;
  const base = thin ? baseRate(d, stage, part) : null;
  const baseRatio = base && base.of ? base.hits / base.of : 0;
  const openHere = ticketsOf(d, c.id).filter((t) => t.status === "Open" && ticketStage(t) === stage && partOf(t) === part);
  const level: PartLevel =
    openHere.length || (hits.length && ratio >= 0.3) || flags.length || advice || (!similar.length && baseRatio >= 0.3)
      ? "risk"
      : hits.length || stickies.length || (base && base.hits)
        ? "watch"
        : "safe";
  return { hits, ratio, stickies, flags, base, level, openHere };
}

/** Emails on a case that nobody has put on a ticket yet. */
export function looseEmails(d: Data, c: Case) {
  const T = ticketsOf(d, c.id);
  return d.emails.filter((e) => e.case === c.id && (!e.ticket || !T.some((t) => t.id === e.ticket))).sort((a, b) => b.date.localeCompare(a.date));
}

/** What needs the case owner now: open problems on any stage, the riskiest part of the current stage, and loose emails. */
export function needsNow(d: Data, c: Case) {
  const open = ticketsOf(d, c.id)
    .filter((t) => t.status === "Open")
    .sort((a, b) => ticketStage(a) - ticketStage(b) || a.opened.localeCompare(b.opened));
  const stage = Math.min(c.stage, 5);
  const sim = similarForStage(similarCases(d, c), c, stage);
  const weak = !hasCloseMatches(d, c);
  const risky = PARTS[stage]
    .map((p) => ({ part: p, info: partInfo(d, c, stage, p.key, sim, weak) }))
    .filter((x) => x.info.level === "risk")
    .sort((a, b) => b.info.ratio - a.info.ratio)[0];
  return {
    stage,
    open,
    risky: risky ? { part: risky.part, hits: risky.info.hits.length, of: sim.length, noMemory: risky.info.flags.length > 0 || risky.info.stickies.some((x) => x.kind === "advice") } : null,
    loose: c.stage < 6 ? looseEmails(d, c).length : 0,
  };
}

export type { Note };
