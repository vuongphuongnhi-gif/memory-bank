import { useState } from "react";
import { useStore } from "../lib/store";
import { firstName, fmtDate, today } from "../lib/stages";
import { needsConfirm, nextId, type Sticky, type partInfo } from "../lib/memory";
import { T } from "./Term";
import type { Case } from "../lib/types";
import type { Part, PartContext } from "../lib/stages";

export const partAnchor = (stage: number, key: string) => `part-${stage}-${key}`.replace(/[^\w-]/g, "-");

interface Props {
  c: Case;
  stage: number;
  part: Part;
  ctx: PartContext;
  info: ReturnType<typeof partInfo>;
  of: number; // how many similar cases the counts are out of
  mostCommon: boolean;
  readOnly: boolean; // closed cases are a record, not a to-do list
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
        <a key={id} className="src" href={`#${id}`} aria-label={`Open case ${id}`}>
          {id}
        </a>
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

/** One part of the case at one stage: review it, see how often it went wrong before, and read the notes. */
export function PartRow({ c, stage, part, ctx, info, of, mostCommon, readOnly, compact }: Props) {
  const { data } = useStore();
  const [showAll, setShowAll] = useState(false);
  const done = !readOnly && !!data.checks[c.id]?.[`${stage}|${part.key}`];
  const anchor = partAnchor(stage, part.key);
  const { hits, ratio, stickies, flags, base, level, openHere } = info;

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

  return (
    <div className={`part ${level}` + (done ? " done" : "")} id={anchor} tabIndex={-1}>
      <div className="part-left">
        <ReviewBox c={c} stage={stage} part={part} readOnly={readOnly} />
        <div className="part-main">
          <b className="pname">{part.label}</b>
          {done && <span className="chip ok">Reviewed</span>}
          <span className="value">
            <T>{part.value(c, ctx)}</T>
          </span>
          {openHere.map((t) => (
            <button
              key={t.id}
              className="link open-here"
              onClick={() => {
                const el = document.getElementById(`ticket-${t.id}`);
                el?.scrollIntoView({ block: "start" });
                el?.focus({ preventScroll: true });
              }}
            >
              Open problem: {t.title}
            </button>
          ))}
          {of > 0 && (
            <div className="pain">
              <span className="bar" aria-hidden="true">
                <i style={{ width: `${ratio * 100}%` }} />
              </span>
              <span>
                {hits.length ? (
                  <>
                    Went wrong on <b>{hits.length} of {of}</b> similar cases
                  </>
                ) : (
                  <>Fine on all {of} similar cases</>
                )}
              </span>
              {mostCommon && <span className="chip warn">Most common</span>}
            </div>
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
          {hits.length > 0 && (
            <details className="past">
              <summary>What happened on those cases</summary>
              <ul>
                {hits.flatMap((h) =>
                  h.tickets.map((t) => (
                    <li key={t.id}>
                      <a className="src" href={`#${h.case.id}`} aria-label={`Open case ${h.case.id}`}>
                        {h.case.id}
                      </a>{" "}
                      <T>{t.title}</T>
                      {t.fix && (
                        <div className="mut">
                          <T>{t.fix}</T>
                        </div>
                      )}
                    </li>
                  )),
                )}
              </ul>
            </details>
          )}
        </div>
      </div>
      <div className="part-right">
        {flags.map((f) => (
          <div className="flag" key={f}>
            {f}
          </div>
        ))}
        {(showAll ? stickies : stickies.slice(0, 3)).map((s) => (
          <StickyNote key={s.id} s={s} readOnly={readOnly} />
        ))}
        {stickies.length > 3 && (
          <button className="link more" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
            {showAll ? "Show fewer notes" : `Show ${stickies.length - 3} more note${stickies.length - 3 > 1 ? "s" : ""}`}
          </button>
        )}
        {!flags.length && !stickies.length && <p className="none">No notes yet. If you learn something here, add a tip below.</p>}
      </div>
    </div>
  );
}

/** One "+ Add a tip" per stage: pick the part, write the tip, choose whether similar cases see it. */
export function StageTip({ c, stage, parts }: { c: Case; stage: number; parts: Part[] }) {
  const { data, me, saveNote } = useStore();
  const [open, setOpen] = useState(false);
  const [part, setPart] = useState("");
  const [text, setText] = useState("");
  const [share, setShare] = useState(true);
  const ready = !!part && !!text.trim();
  const add = () => {
    if (!ready) return;
    saveNote({ id: nextId(data.notes.map((n) => n.id), "N-"), case: c.id, stage, part, text: text.trim(), by: me, at: today(), share });
    setText("");
    setPart("");
    setOpen(false);
  };
  if (!open)
    return (
      <div className="stage-tip">
        <button className="sec" onClick={() => setOpen(true)}>
          + Add a tip
        </button>
        <span className="sm mut">Something worth knowing next time? It shows as {firstName(me)}'s tip.</span>
      </div>
    );
  return (
    <div className="mini-form stage-tip-form">
      <h3>Your tip</h3>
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
      <label>
        Tip
        <textarea rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Ask for the owner register with the invite" />
      </label>
      <label className="tick">
        <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Also show on similar cases
      </label>
      <div className="row">
        <button className="sec" onClick={add} disabled={!ready}>
          Add {firstName(me)}'s tip
        </button>
        <button onClick={() => setOpen(false)}>Cancel</button>
        {!ready && <span className="hint">Choose a part and write the tip first.</span>}
      </div>
    </div>
  );
}
