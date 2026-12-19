import { useState } from "react";
import { useStore } from "../lib/store";
import { firstName, fmtDate, today } from "../lib/stages";
import { needsConfirm, nextId, partOf, ticketStage, type Sticky, type partInfo } from "../lib/memory";
import { T } from "./Term";
import { CaseLink } from "./Peek";
import { NewTicket, TicketCard } from "./Tickets";
import type { Case } from "../lib/types";
import type { Part, PartContext } from "../lib/stages";

export const partAnchor = (stage: number, key: string) => `part-${stage}-${key}`.replace(/[^\w-]/g, "-");

interface Props {
  c: Case;
  stage: number;
  part: Part;
  parts: Part[];
  ctx: PartContext;
  info: ReturnType<typeof partInfo>;
  of: number; // how many similar cases the counts are out of
  mostCommon: boolean;
  startHere: boolean;
  readOnly: boolean; // closed cases are a record, not a to-do list
  open: boolean;
  onToggle: () => void;
  compact?: boolean; // nothing went wrong and there is nothing to read: one line
}

/** The tick box that marks a part as reviewed (closed cases show it ticked and locked). */
function ReviewBox({ c, stage, part, readOnly }: { c: Case; stage: number; part: Part; readOnly: boolean }) {
  const { data, setCheck } = useStore();
  const key = `${stage}|${part.key}`;
  const done = !!data.checks[c.id]?.[key];
  return (
    <label className="check" title={readOnly ? "Closed case" : done ? "Reviewed" : "Mark as reviewed"}>
      <input
        type="checkbox"
        checked={readOnly || done}
        disabled={readOnly}
        onChange={(e) => setCheck(c.id, key, e.target.checked)}
        aria-label={`${part.label}: mark as reviewed`}
      />
    </label>
  );
}

function SourceLinks({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <span className="sources">
      from{" "}
      {ids.map((id) => (
        <CaseLink key={id} id={id} />
      ))}
    </span>
  );
}

/** One sticky note: what it says, where it came from, and (when it is getting old) a button to confirm it still holds. */
function StickyNote({ s, readOnly }: { s: Sticky; readOnly: boolean }) {
  const { data, me, deleteNote, confirm } = useStore();
  const [askDelete, setAskDelete] = useState(false);
  const conf = data.confirms[s.id];
  const mine = s.kind === "tip" && s.author === me && !s.sources.length;
  return (
    <div className={"sticky " + s.kind} title={s.code}>
      <span className="tag">{s.label}</span>
      <b>
        <T>{s.title}</T>
      </b>
      {s.body && (
        <span>
          <T>{s.body}</T>
        </span>
      )}
      <span className="meta">
        <span>{s.meta}</span>
        <SourceLinks ids={s.sources} />
      </span>
      {conf && (
        <span className="meta">
          ✓ Still true: confirmed by {firstName(conf.by)} on {fmtDate(conf.at)}
        </span>
      )}
      {!readOnly && (needsConfirm(s, data.confirms) || mine) && (
        <span className="actions">
          {needsConfirm(s, data.confirms) && (
            <button className="link" onClick={() => confirm(s.id)}>
              Over 6 months old. Still true? Confirm
            </button>
          )}
          {mine &&
            (askDelete ? (
              <span>
                Delete this tip?{" "}
                <button className="link" onClick={() => deleteNote(s.id)}>
                  Yes, delete
                </button>{" "}
                <button className="link" onClick={() => setAskDelete(false)}>
                  Keep it
                </button>
              </span>
            ) : (
              <button className="link" onClick={() => setAskDelete(true)}>
                Delete my tip
              </button>
            ))}
        </span>
      )}
    </div>
  );
}

/** A tip on one part: write it, choose whether similar cases see it. */
function PartTip({ c, stage, part, onDone }: { c: Case; stage: number; part: Part; onDone: () => void }) {
  const { data, me, saveNote } = useStore();
  const [text, setText] = useState("");
  const [share, setShare] = useState(true);
  const ready = !!text.trim();
  const add = () => {
    if (!ready) return;
    saveNote({ id: nextId(data.notes.map((n) => n.id), "N-"), case: c.id, stage, part: part.key, text: text.trim(), by: me, at: today(), share });
    onDone();
  };
  return (
    <div className="mini-form">
      <h3>Your tip on {part.label}</h3>
      <label>
        Tip
        <textarea rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Ask for the owner register with the invite" autoFocus />
      </label>
      <label className="tick">
        <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Also show on similar cases
      </label>
      <div className="row">
        <button className="sec" onClick={add} disabled={!ready}>
          Add {firstName(me)}'s tip
        </button>
        <button onClick={onDone}>Cancel</button>
        {!ready && <span className="hint">Write the tip first.</span>}
      </div>
    </div>
  );
}

/**
 * One part of the case at one stage. Closed, it is one line that says how it stands: open problems, how often it went
 * wrong on similar cases, how many notes. Opened, it shows the problems, the notes and what happened before, and lets
 * you report a problem or add a tip on this part.
 */
export function PartRow({ c, stage, part, parts, ctx, info, of, mostCommon, startHere, readOnly, open, onToggle, compact }: Props) {
  const { data } = useStore();
  const [form, setForm] = useState<"" | "problem" | "tip">("");
  const done = !readOnly && !!data.checks[c.id]?.[`${stage}|${part.key}`];
  const anchor = partAnchor(stage, part.key);
  const { hits, stickies, flags, base, level, openHere } = info;
  const mine = data.tickets.filter((t) => t.case === c.id && ticketStage(t) === stage && partOf(t) === part.key);
  const fixedHere = mine.filter((t) => t.status !== "Open");
  const noMemory = flags.length > 0 || stickies.some((s) => s.kind === "advice");
  const nNotes = stickies.length + flags.length;

  if (compact)
    return (
      <div className={"part compact" + (done ? " done" : "")} id={anchor} tabIndex={-1}>
        <ReviewBox c={c} stage={stage} part={part} readOnly={readOnly} />
        <div>
          <b className="pname-sm">{part.label}</b> <span className="value inline">{part.value(c, ctx)}</span>
          {done && <span className="chip ok">Reviewed</span>}
        </div>
        <span className="fine">{of ? `Fine on all ${of} similar cases` : "No past cases to learn from yet"}</span>
      </div>
    );

  const edge = openHere.length ? "has-open" : noMemory ? "no-memory" : level === "risk" ? "risk" : "watch";
  const bodyId = `${anchor}-body`;
  return (
    <div className={`part ${edge}` + (done ? " done" : "") + (open ? " is-open" : "")} id={anchor} tabIndex={-1}>
      <div className="part-head">
        <ReviewBox c={c} stage={stage} part={part} readOnly={readOnly} />
        <button className="part-toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="part-title">
            <span className="pname">{part.label}</span>
            {startHere && <span className="chip start">Start here</span>}
            {done && <span className="chip ok">Reviewed</span>}
          </span>
          <span className="value">{part.value(c, ctx)}</span>
          <span className="part-sum">
            {readOnly && mine.length > 0 && (
              <span className="chip">
                Went wrong on this case{mine.length > 1 ? ` (${mine.length})` : ""}
              </span>
            )}
            {openHere.length > 0 && (
              <span className="chip chip-open">
                {openHere.length} open problem{openHere.length > 1 ? "s" : ""}
              </span>
            )}
            {noMemory ? (
              <span className="chip chip-new">No memory yet</span>
            ) : of > 0 ? (
              <span className="pain">
                <span className="bar" aria-hidden="true">
                  <i style={{ width: `${(hits.length / of) * 100}%` }} />
                </span>
                {hits.length ? (
                  <span>
                    Went wrong on <b>{hits.length} of {of}</b> similar cases
                  </span>
                ) : (
                  <span>Fine on all {of} similar cases</span>
                )}
              </span>
            ) : null}
            {mostCommon && <span className="chip warn">Most common</span>}
            {nNotes > 0 && (
              <span className="count">
                {nNotes} note{nNotes > 1 ? "s" : ""}
              </span>
            )}
          </span>
          <span className="chev" aria-hidden="true">
            {open ? "Close ▴" : "Open ▾"}
          </span>
        </button>
      </div>

      {open && (
        <div className="part-body" id={bodyId}>
          <div className="part-left">
            {(readOnly ? mine : openHere).map((t) => (
              <TicketCard key={t.id} c={c} t={t} parts={parts} readOnly={readOnly} />
            ))}
            {hits.length > 0 && (
              <details className="past">
                <summary>What happened on the {hits.length} similar cases</summary>
                <ul>
                  {hits.flatMap((h) =>
                    h.tickets.map((t) => (
                      <li key={t.id}>
                        <CaseLink id={h.case.id} label={h.case.client} /> <T>{t.title}</T>
                        {t.fix && (
                          <div className="mut">
                            What worked: <T>{t.fix}</T>
                          </div>
                        )}
                      </li>
                    )),
                  )}
                </ul>
              </details>
            )}
            {base && base.hits > 0 && (
              <details className="past">
                <summary>
                  Across all {base.of} past cases: went wrong on {base.hits} {base.hits === 1 ? "case" : "cases"}
                </summary>
                <ul>
                  {base.top.map((t) => (
                    <li key={t.title}>
                      <T>{t.title}</T> {t.n > 1 && <span className="mut">({t.n} cases)</span>} <SourceLinks ids={t.cases} />
                      {t.fix && (
                        <div className="mut">
                          What worked: <T>{t.fix}</T>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {!readOnly && fixedHere.length > 0 && (
              <details className="past">
                <summary>Fixed earlier on this case ({fixedHere.length})</summary>
                {fixedHere.map((t) => (
                  <TicketCard key={t.id} c={c} t={t} parts={parts} readOnly={readOnly} />
                ))}
              </details>
            )}
            {!readOnly &&
              (form === "problem" ? (
                <NewTicket c={c} stage={stage} parts={parts} preset={part.key} onDone={() => setForm("")} />
              ) : form === "tip" ? (
                <PartTip c={c} stage={stage} part={part} onDone={() => setForm("")} />
              ) : (
                <div className="row part-actions">
                  <button className="sec" onClick={() => setForm("problem")}>
                    Report a problem here
                  </button>
                  <button onClick={() => setForm("tip")}>Add a tip here</button>
                </div>
              ))}
          </div>
          <div className="part-right">
            {flags.map((f) => (
              <div className="flag" key={f}>
                {f}
              </div>
            ))}
            {stickies.map((s) => (
              <StickyNote key={s.id} s={s} readOnly={readOnly} />
            ))}
            {!nNotes && <p className="none">No notes yet. If you learn something here, add a tip.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
