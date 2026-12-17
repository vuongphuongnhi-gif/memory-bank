import { useState } from "react";
import { useStore } from "../lib/store";
import { firstName, fmtDate, today } from "../lib/stages";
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
  const { data, me, setCheck, saveNote, deleteNote, confirm } = useStore();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [share, setShare] = useState(true);
  const [showAll, setShowAll] = useState(false);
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
                  {t.title} {t.n > 1 && <span className="mut">({t.n} cases)</span>}{" "}
                  {t.cases.map((id) => (
                    <a key={id} className="src" href={`#${id}`}>
                      {id}
                    </a>
                  ))}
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
                    <a className="src" href={`#${h.case.id}`}>
                      {h.case.id}
                    </a>{" "}
                    {t.title}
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
        {(showAll ? stickies : stickies.slice(0, 3)).map((s) => (
          <div className={"sticky " + s.kind} key={s.id}>
            <span className="tag">{s.label}</span>
            <b>{s.title}</b>
            {s.body && <span>{s.body}</span>}
            <span className="meta">
              {s.meta}
              {s.sources.length > 0 && (
                <span>
                  · from{" "}
                  {s.sources.map((id) => (
                    <a key={id} className="src" href={`#${id}`}>
                      {id}
                    </a>
                  ))}
                </span>
              )}
            </span>
            {(s.confirmable || (s.kind === "tip" && s.author === me && !s.sources.length)) && !readOnly && (
              <span className="meta">
                {s.confirmable &&
                  (data.confirms[s.id] ? (
                    <span>
                      ✓ Still true, confirmed by {firstName(data.confirms[s.id].by)} on {fmtDate(data.confirms[s.id].at)}
                    </span>
                  ) : (
                    <button className="link" onClick={() => confirm(s.id)}>
                      Still true? Confirm
                    </button>
                  ))}
                {s.kind === "tip" && s.author === me && !s.sources.length && (
                  <button className="link" onClick={() => deleteNote(s.id)} aria-label="Delete your tip">
                    delete my tip
                  </button>
                )}
              </span>
            )}
          </div>
        ))}
        {stickies.length > 3 && (
          <button className="link more" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
            {showAll ? "Show fewer notes" : `Show ${stickies.length - 3} more note${stickies.length - 3 > 1 ? "s" : ""}`}
          </button>
        )}
        {!flags.length && !stickies.length && <div className="none">{similar.length ? "No past problems here." : "No past cases to learn from yet."}</div>}
        {readOnly ? null : adding ? (
          <div className="note-form">
            <label className="sr" htmlFor={id + "-note"}>
              Your tip on {part.label}
            </label>
            <textarea id={id + "-note"} rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Your tip on ${part.label.toLowerCase()}, e.g. what to ask for early`} autoFocus />
            <label className="tick">
              <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Also show on similar cases
            </label>
            <div className="row">
              <button className="pri" onClick={addNote} disabled={!text.trim()}>
                Add {firstName(me)}'s tip
              </button>
              <button onClick={() => setAdding(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button className="add-note" onClick={() => setAdding(true)}>
            + Tip
          </button>
        )}
      </div>
    </div>
  );
}
