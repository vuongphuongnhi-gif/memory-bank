import { useState } from "react";
import { useStore } from "../lib/store";
import { OUTCOMES, TYPES_BY_STAGE, fmtDate, today } from "../lib/stages";
import { activeStaff, isActive, looseEmails, nextId, partyFor, quietDays, routeTicket, similarTickets, ticketStage } from "../lib/memory";
import { T } from "./Term";
import type { Case, Email, Ticket } from "../lib/types";
import type { Part } from "../lib/stages";

function EmailLine({ e }: { e: Email }) {
  return (
    <div className="email">
      <b>{e.subj}</b> <span className="mut">{fmtDate(e.date)}</span>
      <div className="mut">
        {e.frm} → {e.to}
      </div>
      {e.sum && (
        <div>
          <T>{e.sum}</T>
        </div>
      )}
      {e.boxStatus === "Left" && <div className="mut">Found in {e.box}'s mailbox (has left the team)</div>}
    </div>
  );
}

function AddEmail({ c, ticketId, onDone }: { c: Case; ticketId: string; onDone: () => void }) {
  const { data, me, saveEmail } = useStore();
  const [frm, setFrm] = useState("");
  const [subj, setSubj] = useState("");
  const [sum, setSum] = useState("");
  const save = () => {
    if (!subj.trim()) return;
    saveEmail({ id: nextId(data.emails.map((x) => x.id), "E-"), case: c.id, ticket: ticketId, date: today(), frm: frm.trim() || "Unknown sender", to: me, subj: subj.trim(), sum: sum.trim(), box: me, boxStatus: "Active" });
    onDone();
  };
  return (
    <div className="mini-form">
      <div className="two">
        <label>
          From
          <input maxLength={120} value={frm} onChange={(e) => setFrm(e.target.value)} placeholder="e.g. Baxter & Lane" />
        </label>
        <label>
          Subject
          <input maxLength={200} value={subj} onChange={(e) => setSubj(e.target.value)} autoFocus />
        </label>
      </div>
      <label>
        What it says
        <textarea rows={2} maxLength={2000} value={sum} onChange={(e) => setSum(e.target.value)} />
      </label>
      <div className="row">
        <button className="sec" onClick={save} disabled={!subj.trim()}>
          Add email
        </button>
        <button onClick={onDone}>Cancel</button>
        {!subj.trim() && <span className="hint">Write the subject first.</span>}
      </div>
    </div>
  );
}

function Resolve({ t, onDone }: { t: Ticket; onDone: () => void }) {
  const { me, updateTicket } = useStore();
  const [fix, setFix] = useState("");
  const [outcome, setOutcome] = useState(OUTCOMES[0]);
  const [lesson, setLesson] = useState(true);
  const save = () => {
    if (!fix.trim()) return;
    updateTicket(t.id, { status: "Resolved", fix: fix.trim(), outcome, lesson, resolvedBy: me, closed: today(), updated: today() });
    onDone();
  };
  return (
    <div className="mini-form">
      <label>
        What worked? (one line)
        <input maxLength={300} value={fix} onChange={(e) => setFix(e.target.value)} autoFocus placeholder="e.g. Moved all signature pages to the end" />
      </label>
      <label>
        Result
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          {OUTCOMES.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      <label className="tick">
        <input type="checkbox" checked={lesson} onChange={(e) => setLesson(e.target.checked)} /> Save as a lesson, so similar cases see it as a note
      </label>
      <div className="row">
        <button className="sec" onClick={save} disabled={!fix.trim()}>
          Mark fixed
        </button>
        <button onClick={onDone}>Cancel</button>
        {!fix.trim() && <span className="hint">Write what worked first.</span>}
      </div>
    </div>
  );
}

function TicketCard({ c, t, parts, readOnly }: { c: Case; t: Ticket; parts: Part[]; readOnly: boolean }) {
  const { data, me, updateTicket } = useStore();
  const [mode, setMode] = useState<"" | "fix" | "email">("");
  const emails = data.emails.filter((e) => e.ticket === t.id).sort((a, b) => a.date.localeCompare(b.date));
  const open = t.status === "Open";
  const quiet = quietDays(data, t);
  const partLabel = parts.find((p) => p.key === (t.part ?? t.doc))?.label;
  const who = open ? t.to ?? t.by : t.resolvedBy ?? t.to ?? t.by;
  return (
    <article className={"ticket" + (open ? " open" : "")} id={`ticket-${t.id}`} tabIndex={-1} title={t.id}>
      <div className="ticket-top">
        <b>
          <T>{t.title}</T>
        </b>
        <span className={"chip " + (open ? "chip-open" : "chip-fixed")}>{open ? "Open" : "Fixed"}</span>
        {quiet >= 7 && <span className="chip warn">Quiet {quiet} days</span>}
      </div>
      <div className="ticket-meta">
        <T>{t.type}</T>
        {partLabel ? ` · ${partLabel}` : ""} · {fmtDate(t.opened)} · {open ? `with ${who}` : `fixed by ${who}`}
        {open && t.why ? ` (${t.why})` : ""}
        {!open && !readOnly && (
          <>
            {" · "}
            <button className="link quiet" onClick={() => updateTicket(t.id, { status: "Open", lesson: false, to: me, why: `reopened by ${me}`, updated: today() })}>
              Reopen
            </button>
          </>
        )}
      </div>
      {t.what && (
        <p>
          <T>{t.what}</T>
        </p>
      )}
      {t.fix && (
        <p>
          <b>{open ? "Tried before:" : "What worked:"}</b> <T>{t.fix}</T> {!open && t.lesson && <span className="chip">Saved as lesson</span>}
        </p>
      )}
      {emails.length > 0 && (
        <details open={open}>
          <summary>
            {emails.length} email{emails.length > 1 ? "s" : ""}
          </summary>
          {emails.map((e) => (
            <EmailLine e={e} key={e.id} />
          ))}
        </details>
      )}
      {open && !readOnly && mode === "" && (
        <div className="row">
          <button className="sec" onClick={() => setMode("fix")}>
            Mark fixed
          </button>
          <button onClick={() => setMode("email")}>+ Add email</button>
          <label className="inline">
            Reassign
            <select value={t.to ?? t.by} onChange={(e) => updateTicket(t.id, { to: e.target.value, why: `reassigned by ${me}`, updated: today() })}>
              {activeStaff(data).map((n) => (
                <option key={n}>{n}</option>
              ))}
              {!isActive(data, t.to ?? t.by) && <option>{t.to ?? t.by}</option>}
            </select>
          </label>
        </div>
      )}
      {mode === "fix" && <Resolve t={t} onDone={() => setMode("")} />}
      {mode === "email" && <AddEmail c={c} ticketId={t.id} onDone={() => setMode("")} />}
    </article>
  );
}

function NewTicket({ c, stage, parts, onDone }: { c: Case; stage: number; parts: Part[]; onDone: () => void }) {
  const { data, me, saveTicket } = useStore();
  const types = TYPES_BY_STAGE[stage];
  const [type, setType] = useState(types[0]);
  const [part, setPart] = useState("");
  const [title, setTitle] = useState("");
  const [what, setWhat] = useState("");
  const route = routeTicket(data, c, stage);
  const alike = similarTickets(data, c, stage, `${title} ${what}`);
  const ready = !!part && !!title.trim();
  const save = () => {
    if (!ready) return;
    saveTicket({
      id: nextId(data.tickets.map((t) => t.id), "T-"),
      case: c.id,
      opened: today(),
      by: me,
      type,
      stage,
      doc: stage === 1 ? "Whole case" : part,
      part,
      title: title.trim(),
      what: what.trim(),
      fix: "",
      outcome: "",
      status: "Open",
      to: route.to,
      why: route.why,
      updated: today(),
    });
    onDone();
  };
  return (
    <div className="mini-form new-ticket">
      <h3>Report a problem on {c.id}</h3>
      <div className="two">
        <label>
          Which part?
          <select value={part} onChange={(e) => setPart(e.target.value)} autoFocus>
            <option value="">Choose a part</option>
            {parts.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        {types.length > 1 && (
          <label>
            Kind
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {types.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label>
        What's the problem?
        <input maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Counsel wants the signature pages moved" />
      </label>
      <label>
        Details
        <textarea rows={2} maxLength={2000} value={what} onChange={(e) => setWhat(e.target.value)} />
      </label>
      <div className="route">
        Goes to <b>{route.to}</b> <span className="mut">({route.why})</span>
        {alike.length > 0 && (
          <>
            <p className="sm">
              <b>Same problem before</b>
            </p>
            {alike.map((t) => {
              const tc = data.cases.find((x) => x.id === t.case);
              return (
                <div className="email" key={t.id}>
                  <b>
                    <T>{t.title}</T>
                  </b>{" "}
                  <span className="mut">
                    <a className="src" href={`#${t.case}`} aria-label={`Open case ${t.case}`}>
                      {t.case}
                    </a>
                    {tc ? ` ${partyFor(tc, ticketStage(t))}` : ""}, {fmtDate(t.opened)}
                  </span>
                  <div>
                    What worked: <T>{t.fix}</T>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
      <div className="row">
        <button className="sec" onClick={save} disabled={!ready}>
          Report problem
        </button>
        <button onClick={onDone}>Cancel</button>
        {!ready && <span className="hint">{!part ? "Choose the part first." : "Write the problem first."}</span>}
      </div>
    </div>
  );
}

/** The problems on this case at this stage, with a form to report a new one. */
export function StageTickets({ c, stage, parts, readOnly }: { c: Case; stage: number; parts: Part[]; readOnly: boolean }) {
  const { data } = useStore();
  const [adding, setAdding] = useState(false);
  const list = data.tickets
    .filter((t) => t.case === c.id && ticketStage(t) === stage)
    .sort((a, b) => (a.status === "Open" ? 0 : 1) - (b.status === "Open" ? 0 : 1) || b.opened.localeCompare(a.opened));
  const openN = list.filter((t) => t.status === "Open").length;
  return (
    <section className="stage-tickets" aria-labelledby={`tk-${stage}`}>
      <div className="section-head">
        <h3 id={`tk-${stage}`}>
          {readOnly ? "What went wrong at this stage" : "Problems at this stage"} <span className="mut">({openN ? `${openN} open, ` : ""}{list.length} in all)</span>
        </h3>
        {!adding && !readOnly && (
          <button className="sec" onClick={() => setAdding(true)}>
            + Report a problem
          </button>
        )}
      </div>
      {adding && <NewTicket c={c} stage={stage} parts={parts} onDone={() => setAdding(false)} />}
      {(readOnly ? list : list.filter((t) => t.status === "Open")).map((t) => (
        <TicketCard key={t.id} c={c} t={t} parts={parts} readOnly={readOnly} />
      ))}
      {!readOnly && list.length > openN && (
        <details className="fixed-list">
          <summary>Fixed earlier at this stage ({list.length - openN})</summary>
          {list
            .filter((t) => t.status !== "Open")
            .map((t) => (
              <TicketCard key={t.id} c={c} t={t} parts={parts} readOnly={readOnly} />
            ))}
        </details>
      )}
      {!list.length && !adding && <p className="sm mut">{readOnly ? "Nothing went wrong at this stage." : "None so far."}</p>}
    </section>
  );
}

/** Emails on the case that nobody has put on a problem yet. */
export function LooseEmails({ c }: { c: Case }) {
  const { data, updateEmail } = useStore();
  const tickets = data.tickets.filter((t) => t.case === c.id);
  const loose = looseEmails(data, c);
  if (!loose.length) return null;
  return (
    <details className="loose" id="loose-emails" tabIndex={-1}>
      <summary>
        <h3>Emails not on a problem yet ({loose.length})</h3>
      </summary>
      <p className="sm mut">Put each one on a problem so it shows up next time someone has the same problem.</p>
      {loose.map((e) => (
        <div key={e.id}>
          <EmailLine e={e} />
          {tickets.length > 0 && (
            <label className="inline put-on">
              Put on
              <select value="" onChange={(ev) => ev.target.value && updateEmail(e.id, { ticket: ev.target.value })}>
                <option value="">Choose a problem</option>
                {tickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title.length > 50 ? t.title.slice(0, 50) + "…" : t.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      ))}
    </details>
  );
}
