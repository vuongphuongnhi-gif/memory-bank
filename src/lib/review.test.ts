import { describe, expect, it } from "vitest";
import seed from "../data/seed.json";
import type { Data } from "./types";
import { fmtDate, toIso } from "./stages";
import { splitTerms } from "./glossary";
import { parseImport } from "./store";
import { getCase, looseEmails, needsConfirm, needsNow, partInfo, similarCases, similarForStage, stickiesFor, whatsNew, type Sticky } from "./memory";

const data = (): Data => ({ ...(structuredClone(seed) as unknown as Omit<Data, "checks" | "confirms">), checks: {}, confirms: {} });

describe("how loud each part looks", () => {
  const d = data();
  const c = getCase(d, "C-131")!;
  const sim = similarForStage(similarCases(d, c), c, 4);
  it("marks a part that went wrong on 30% or more of similar cases as a risk", () => {
    expect(partInfo(d, c, 4, "AML checklist", sim, false).level).toBe("risk");
  });
  it("folds a part with no past problems and nothing to read", () => {
    expect(partInfo(d, c, 4, "Investor questionnaire", sim, false).level).toBe("safe");
  });
  it("drops the red 'no memory' flag when a note already says what to do", () => {
    const n = getCase(d, "C-133")!;
    const info = partInfo(d, n, 1, "law", similarCases(d, n), false);
    expect(info.stickies.some((s) => s.kind === "advice")).toBe(true);
    expect(info.flags).toEqual([]);
    expect(info.level).toBe("risk");
  });
});

describe("confirming notes", () => {
  const note = (date: string): Sticky => ({ id: "X", kind: "lesson", label: "", title: "", body: "", meta: "", sources: [], confirmable: true, date });
  it("asks only when a note is over six months old", () => {
    expect(needsConfirm(note("2024-06-01"), {}, "2026-12-18")).toBe(true);
    expect(needsConfirm(note("2026-11-01"), {}, "2026-12-18")).toBe(false);
  });
  it("stops asking once someone confirms it", () => {
    expect(needsConfirm(note("2024-06-01"), { X: { by: "Linh Pham", at: "2026-12-01" } }, "2026-12-18")).toBe(false);
  });
  it("keeps internal ids out of the note text", () => {
    const d = data();
    const s = stickiesFor(d, getCase(d, "C-131")!, 4, "Tax forms");
    for (const x of s) expect(x.meta).not.toMatch(/\b(NG|T|SL|EM)-\d+/);
  });
});

describe("dates and words", () => {
  it("writes every date the same way", () => {
    expect(fmtDate("2024-09-17")).toBe("17 Sep 2024");
    expect(fmtDate("Dec 2026")).toBe("Dec 2026");
    expect(toIso("Dec 2026")).toBe("2026-12-01");
  });
  it("explains each term once, and W-8BEN-E as one term", () => {
    const parts = splitTerms("W-8BEN-E wrong, so NIGO; another NIGO and a W-8");
    expect(parts.filter((p) => p.term).map((p) => p.term)).toEqual(["W-8BEN-E", "NIGO", "W-8"]);
    expect(parts.map((p) => p.text).join("")).toBe("W-8BEN-E wrong, so NIGO; another NIGO and a W-8");
  });
});

describe("loading a data file", () => {
  it("says plainly when the file is not data", () => {
    expect(parseImport("not json")).toHaveProperty("error");
    expect(parseImport("[]")).toHaveProperty("error");
    expect(parseImport(JSON.stringify({ cases: [] }))).toHaveProperty("error");
  });
  it("refuses a file with a broken case and loads nothing", () => {
    const d = data();
    const r = parseImport(JSON.stringify({ ...d, cases: [{ id: "C-1" }] }));
    expect("error" in r && r.error).toMatch(/Case number 1/);
  });
  it("loads a file made with Download data", () => {
    const d = data();
    d.notes.push({ id: "N-9", case: "C-131", stage: 4, part: "Tax forms", text: "Hi", by: "Tom Reyes", at: "2026-12-18", share: true });
    const r = parseImport(JSON.stringify(d));
    expect("data" in r && r.data.notes.some((n) => n.id === "N-9")).toBe(true);
  });
});

describe("needs you now", () => {
  it("lists the open problem, the riskiest part and the loose emails", () => {
    const d = data();
    const c = getCase(d, "C-131")!;
    const n = needsNow(d, c);
    expect(n.open.map((t) => t.case)).toEqual(n.open.map(() => "C-131"));
    expect(n.open.length).toBeGreaterThan(0);
    expect(n.risky?.part.key).toBe("AML checklist");
    expect(n.loose).toBe(looseEmails(d, c).length);
  });
  it("does not call an owner who left 'new' on a closed case", () => {
    const d = data();
    const c = getCase(d, "C-104")!;
    expect(whatsNew(d, c)).toContain(`Owner ${c.owner} has left`);
    expect(whatsNew(d, c, { closed: true })).not.toContain(`Owner ${c.owner} has left`);
  });
});
