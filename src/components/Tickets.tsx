import { useState } from "react";
import { useStore } from "../lib/store";
import { OUTCOMES, TYPES_BY_STAGE, fmtDate, today } from "../lib/stages";
import { activeStaff, isActive, nextId, partyFor, quietDays, routeTicket, similarTickets, ticketStage } from "../lib/memory";
import type { Case, Email, Ticket } from "../lib/types";
import type { Part } from "../lib/stages";

function EmailLine({ e }: { e: Email }) {
  return (
    <div className="email">
      <b>{e.subj}</b> <span className="mut">{fmtDate(e.date, false)}</span>
      <div className="mut">
        {e.frm} → {e.to}
      </div>
      {e.sum && <div>{e.sum}</div>}
      {e.boxStatus === "Left" && <div className="left">Found in {e.box}'s mailbox (left the team)</div>}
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
        <button className="pri" onClick={save} disabled={!subj.trim()}>
          Add email
        </button>
        <button onClick={onDone}>Cancel</button>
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
        <input type="checkbox" checked={lesson} onChange={(e) => setLesson(e.target.checked)} /> Save as a lesson, so similar cases see it as a sticky note
      </label>
      <div className="row">
        <button className="pri" onClick={save} disabled={!fix.trim()}>
          Mark fixed
        </button>
        <button onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

function TicketCard({ c, t, parts, readOnly }: { c: Case; t: Ticket; parts: Part[]; readOnly: boolean }) {
  const { data, updateTicket } = useStore();
  const [mode, setMode] = useState<"" | "fix" | "email">("");
  const emails = data.emails.filter((e) => e.ticket === t.id).sort((a, b) => a.date.localeCompare(b.date));
  const open = t.status === "Open";
  const quiet = quietDays(data, t);
  const partLabel = parts.find((p) => p.key === (t.part ?? t.doc))?.label;
  return (
    <article className={"ticket" + (open ? " open" : "")}>
      <div className="ticket-top">
        <b>{t.title}</b>
        <span className={"chip " + (open ? "chip-open" : "chip-fixed")}>{open ? "Open" : "Fixed"}</span>
        {quiet >= 7 && <span className="chip warn">quiet {quiet} days</span>}
      </div>
      <div className="sm mut">
        {t.id} · {t.type}
        {partLabel ? ` · ${partLabel}` : ""} · {fmtDate(t.opened)} · {open ? `with ${t.to ?? t.by}` : `fixed by ${t.resolvedBy ?? t.to ?? t.by}`}
        {open && t.why ? ` (${t.why})` : ""}
      </div>
      {t.what && <p>{t.what}</p>}
      {t.fix && (
        <p>
          <b>What worked:</b> {t.fix} {t.lesson && <span className="chip">saved as lesson</span>}
        </p>
      )}
      {emails.length > 0 && (
        <details open={open}>
          <summary className="sm">
            {emails.length} email{emails.length > 1 ? "s" : ""}
          </summary>
          {emails.map((e) => (
            <EmailLine e={e} key={e.id} />
          ))}
        </details>
      )}
      {open && !readOnly && mode === "" && (
        <div className="row">
          <button className="pri" onClick={() => setMode("fix")}>
            Mark fixed
          </button>
          <button onClick={() => setMode("email")}>+ Add email</button>
          <label className="inline sm">
            Reassign
            <select value={t.to ?? t.by} onChange={(e) => updateTicket(t.id, { to: e.target.value, why: "reassigned", updated: today() })}>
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
  const [part, setPart] = useState(parts[0].key);
  const [title, setTitle] = useState("");
  const [what, setWhat] = useState("");
  const route = routeTicket(data, c, stage);
  const alike = similarTickets(data, c, stage, `${title} ${what}`);
  const save = () => {
    if (!title.trim()) return;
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
      <h3>New problem at this stage</h3>
      <div className="two">
        <label>
          Which part?
          <select value={part} onChange={(e) => setPart(e.target.value)}>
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
        <input maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder="e.g. Counsel wants the signature pages moved" />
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
                  <b>{t.title}</b>{" "}
                  <span className="mut">
                    {t.case}
                    {tc ? ` (${partyFor(tc, ticketStage(t))})` : ""}, {fmtDate(t.opened)}
                  </span>
                  <div>What worked: {t.fix}</div>
                </div>
              );
            })}
          </>
        )}
      </div>
      <div className="row">
        <button className="pri" onClick={save} disabled={!title.trim()}>
          Open ticket
        </button>
        <button onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}

/** The tickets on this case at this stage, with a form to open a new one. */
export function StageTickets({ c, stage, parts, readOnly }: { c: Case; stage: number; parts: Part[]; readOnly: boolean }) {
  const { data } = useStore();
  const [adding, setAdding] = useState(false);
  const T = data.tickets
    .filter((t) => t.case === c.id && ticketStage(t) === stage)
    .sort((a, b) => (a.status === "Open" ? 0 : 1) - (b.status === "Open" ? 0 : 1) || b.opened.localeCompare(a.opened));
  return (
    <section className="stage-tickets">
      <div className="section-head">
        <h3>
          {readOnly ? "What went wrong at this stage" : "Problems on this case at this stage"} ({T.length})
        </h3>
        {!adding && !readOnly && (
          <button className="pri" onClick={() => setAdding(true)}>
            + New ticket
          </button>
        )}
      </div>
      {adding && <NewTicket c={c} stage={stage} parts={parts} onDone={() => setAdding(false)} />}
      {T.map((t) => (
        <TicketCard key={t.id} c={c} t={t} parts={parts} readOnly={readOnly} />
      ))}
      {!T.length && !adding && <p className="sm mut">{readOnly ? "Nothing went wrong at this stage." : "None so far."}</p>}
    </section>
  );
}

/** Emails on the case that nobody has put on a ticket yet. */
export function LooseEmails({ c }: { c: Case }) {
  const { data, updateEmail } = useStore();
  const T = data.tickets.filter((t) => t.case === c.id);
  const loose = data.emails.filter((e) => e.case === c.id && (!e.ticket || !T.some((t) => t.id === e.ticket))).sort((a, b) => b.date.localeCompare(a.date));
  if (!loose.length) return null;
  return (
    <details className="loose">
      <summary>
        <h3>Emails not on a ticket yet ({loose.length})</h3>
      </summary>
      <p className="sm mut">Put each one on a ticket so it shows up next time someone has the same problem.</p>
      {loose.map((e) => (
        <div key={e.id}>
          <EmailLine e={e} />
          {T.length > 0 && (
            <label className="inline sm put-on">
              Put on
              <select value="" onChange={(ev) => ev.target.value && updateEmail(e.id, { ticket: ev.target.value })}>
                <option value="">choose a ticket</option>
                {T.map((t) => (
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
