import { useState } from "react";
import { useStore } from "../lib/store";
import { today } from "../lib/stages";
import { baseRate, nextId, noMemoryFlags, problemsAt, stickiesFor } from "../lib/memory";
import type { Case } from "../lib/types";
import type { Part, PartContext } from "../lib/stages";

interface Props {
  c: Case;
  stage: number;
  part: Part;
  ctx: PartContext;
  similar: Case[];
  mostCommon: boolean;
  weak: boolean; // the similar cases are not close matches
  readOnly: boolean; // closed cases are a record, not a to-do list
}

/** One part of the case at one stage: tick it off, see how often it went wrong before, read and add sticky notes. */
export function PartRow({ c, stage, part, ctx, similar, mostCommon, weak, readOnly }: Props) {
  const { data, me, setCheck, saveNote, deleteNote } = useStore();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [share, setShare] = useState(true);
  const key = `${stage}|${part.key}`;
  const done = !!data.checks[c.id]?.[key];
  const hits = problemsAt(data, similar, stage, part.key);
  const ratio = similar.length ? hits.length / similar.length : 0;
  const flags = noMemoryFlags(data, c, stage, part.key);
  const stickies = stickiesFor(data, c, stage, part.key);
  const thin = weak || !similar.length || flags.length > 0;
  const base = thin ? baseRate(data, stage, part.key) : null;
  const id = `chk-${c.id}-${stage}-${part.key}`.replace(/\W/g, "");

  const addNote = () => {
    if (!text.trim()) return;
    saveNote({ id: nextId(data.notes.map((n) => n.id), "N-"), case: c.id, stage, part: part.key, text: text.trim(), by: me, at: today(), share });
    setText("");
    setAdding(false);
  };

  return (
    <div className={"part" + (done && !readOnly ? " done" : "")}>
      <div className="part-left">
        <input type="checkbox" id={id} checked={readOnly || done} disabled={readOnly} onChange={(e) => setCheck(c.id, key, e.target.checked)} />
        <label htmlFor={id}>
          <b>{part.label}</b>
        </label>
        <span className="value">{part.value(c, ctx)}</span>
        {similar.length > 0 && (
          <div className={"pain" + (ratio >= 0.5 ? " hot" : "")}>
            <span className="bar" aria-hidden="true">
              <i style={{ width: `${ratio * 100}%` }} />
            </span>
            <span>
              {hits.length ? (
                <>
                  Went wrong on <b>{hits.length} of {similar.length}</b> similar cases
                </>
              ) : (
                <>Fine on all {similar.length} similar cases</>
              )}
            </span>
            {mostCommon && <span className="chip warn">most common</span>}
          </div>
        )}
        {base && base.hits > 0 && (
          <details className="past base">
            <summary>
              Across all {base.of} past cases: went wrong on {base.hits}
            </summary>
            <ul>
              {base.top.map((t) => (
                <li key={t.title}>
                  {t.title} {t.n > 1 && <span className="mut">({t.n} cases)</span>}
                  {t.fix && <div className="mut">What worked: {t.fix}</div>}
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
                    <b>{h.case.id}</b> {t.title}
                    {t.fix && <div className="mut">{t.fix}</div>}
                  </li>
                )),
              )}
            </ul>
          </details>
        )}
      </div>
      <div className="part-right">
        {flags.map((f) => (
          <div className="flag" key={f}>
            {f}
          </div>
        ))}
        {stickies.map((s) => (
          <div className={"sticky " + s.kind} key={s.id}>
            {s.kind === "learned" && <span className="tag">From a case</span>}
            {s.kind === "advice" && <span className="tag">No memory: start here</span>}
            <b>{s.title}</b>
            {s.body && <span>{s.body}</span>}
            <span className="meta">
              {s.meta}
              {s.kind === "note" && (
                <button className="link" onClick={() => deleteNote(s.id)} aria-label="Delete this note">
                  delete
                </button>
              )}
            </span>
          </div>
        ))}
        {!flags.length && !stickies.length && <div className="none">{similar.length ? "No past problems here." : "No past cases to learn from yet."}</div>}
        {readOnly ? null : adding ? (
          <div className="note-form">
            <label className="sr" htmlFor={id + "-note"}>
              Note on {part.label}
            </label>
            <textarea id={id + "-note"} rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder={`e.g. what to watch for on ${part.label.toLowerCase()}`} autoFocus />
            <label className="tick">
              <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Also show on similar cases
            </label>
            <div className="row">
              <button className="pri" onClick={addNote} disabled={!text.trim()}>
                Add note
              </button>
              <button onClick={() => setAdding(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button className="add-note" onClick={() => setAdding(true)}>
            + Note
          </button>
        )}
      </div>
    </div>
  );
}
