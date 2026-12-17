import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { PARTS, STAGES, STAGE_HINTS, fmtDate, today } from "../lib/stages";
import { hasCloseMatches, isActive, lessonPart, lessonsFor, partContext, problemsAt, similarCases, similarForStage, stickiesFor, ticketStage, whatsNew } from "../lib/memory";
import { PartRow } from "./PartRow";
import { LooseEmails, StageTickets } from "./Tickets";
import { CaseBrief } from "./CaseBrief";
import type { Case } from "../lib/types";

export function CaseView({ c }: { c: Case }) {
  const { data, me, updateCase } = useStore();
  const current = Math.min(c.stage, 5);
  const [stage, setStage] = useState(current);
  useEffect(() => setStage(Math.min(c.stage, 5)), [c.id, c.stage]);
  const stepsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = stepsRef.current;
    const el = nav?.querySelector<HTMLElement>('[aria-current="step"]');
    if (nav && el) nav.scrollTo({ left: el.offsetLeft - nav.offsetLeft - 8, behavior: "smooth" });
  }, [stage, c.id]);

  const similar = similarCases(data, c);
  const simHere = similarForStage(similar, c, stage);
  const ctx = partContext(data, c, similar);
  const parts = PARTS[stage];
  const checks = data.checks[c.id] ?? {};
  const news = whatsNew(data, c);
  const weak = !hasCloseMatches(data, c);
  const closed = c.stage === 6;
  const [briefOpen, setBriefOpen] = useState(false);

  const hits = parts.map((p) => problemsAt(data, simHere, stage, p.key).length);
  const maxHits = Math.max(0, ...hits);
  const keys = new Set(parts.map((p) => p.key));
  const otherLessons = lessonsFor(data, c).filter((l) => l.stage === stage && !keys.has(lessonPart(l)));
  const checkedHere = parts.filter((p) => checks[`${stage}|${p.key}`]).length;

  const advance = () => {
    const next = stage + 1;
    updateCase(c.id, { stage: next });
    if (next <= 5) setStage(next);
  };

  return (
    <div className="case-view">
      <header className="case-head">
        <p className="prompt">
          <span className="tri">▲</span>~/cases $ <b>open {c.id}</b>
        </p>
        <div className="head-row">
          <p className="sm mut">
            {c.id} · {c.stage === 6 ? "Closed" : `Stage ${c.stage} of 5: ${STAGES[c.stage]}`}
          </p>
          <button className="brief-btn" onClick={() => setBriefOpen(true)}>
            Case brief
          </button>
        </div>
        <h1>
          {c.client} <em>{c.fund}</em>
        </h1>
        <div className="facts">
          <span>
            <b>Owner</b> {c.owner}
            {!isActive(data, c.owner) && <span className="left"> (left)</span>}
          </span>
          {c.ftype && (
            <span>
              <b>Fund type</b> {c.ftype}
            </span>
          )}
          <span>
            <b>Law firm</b> {c.law}
          </span>
          <span>
            <b>Fund admin</b> {c.admin}
          </span>
          <span>
            <b>Domicile</b> {c.dom.join(", ")}
          </span>
          <span>
            <b>First close</b> {fmtDate(c.close)}
          </span>
          {c.stage === 6 && c.days ? (
            <span>
              <b>Took</b> {c.days} working days, {c.rounds} review rounds, {c.nigo} NIGO returns
            </span>
          ) : null}
        </div>
        {news.length > 0 && (
          <div className="box news">
            <span className="label">New this time</span>
            {news.join(" · ")}
          </div>
        )}
        <p className="sm similar">
          <span className="livedot" aria-hidden="true" />
          <b>Similar past cases ({similar.length}):</b> {similar.map((x) => x.id).join(", ")}{" "}
          <span className="mut">· closed cases with the same law firm, fund admin, client, fund type or domicile</span>
        </p>
        {closed && (
          <p className="box closed-note sm">
            <span className="label">Closed case: read only</span> This is the record of what went wrong and what fixed it. It feeds the sticky notes on new cases, so
            tickets can only be opened on open cases.
          </p>
        )}
        {weak && !closed && (
          <p className="box weak sm">
            <span className="label">No close matches</span> Nothing in the past is really like this case, so the counts below come from the nearest cases and are rough. Blue
            notes say what to ask first, and each part shows what usually goes wrong across all past cases.
          </p>
        )}
      </header>

      <nav className="steps" aria-label="Stages" ref={stepsRef}>
        {[1, 2, 3, 4, 5].map((s) => {
          const nStick = PARTS[s].reduce((n, p) => n + stickiesFor(data, c, s, p.key).length, 0);
          const open = data.tickets.filter((t) => t.case === c.id && ticketStage(t) === s && t.status === "Open").length;
          const status = c.stage === 6 || s < c.stage ? "Done" : s === c.stage ? "You are here" : "Not started";
          return (
            <button key={s} className="step" aria-current={s === stage ? "step" : undefined} onClick={() => setStage(s)}>
              <b>
                {s}. {STAGES[s]}
              </b>
              <span className={status === "You are here" ? "here" : ""}>{status}</span>
              <span className="mut">
                {nStick} note{nStick === 1 ? "" : "s"}
                {open ? ` · ${open} open` : ""}
              </span>
            </button>
          );
        })}
      </nav>

      <section className="stage" aria-labelledby="stage-title">
        <div className="stage-head">
          <div>
            <h2 id="stage-title">
              {stage}. {STAGES[stage]}: {closed ? "what happened on each part" : "check each part of your case"}
            </h2>
            <p className="sm mut">{STAGE_HINTS[stage]}</p>
            {stage === 3 && (
              <p className="sm mut">
                At this stage, similar means the same law firm: {simHere.length ? `${simHere.length} past case${simHere.length > 1 ? "s" : ""} with ${c.law}` : `none with ${c.law}`}.
              </p>
            )}
            {maxHits > 0 && (
              <p className="sm">
                Most often goes wrong here:{" "}
                <b className="hot">
                  {parts
                    .filter((_, i) => hits[i] === maxHits)
                    .map((p) => p.label)
                    .join(", ")}
                </b>{" "}
                ({maxHits} of {simHere.length} similar cases)
              </p>
            )}
          </div>
          {!closed && <div className="progress" aria-label={`${checkedHere} of ${parts.length} checked`}>
            <span className="sm">
              {checkedHere} of {parts.length} checked
            </span>
            <span className="bar">
              <i style={{ width: `${(checkedHere / parts.length) * 100}%` }} />
            </span>
          </div>}
        </div>

        {parts.map((p, i) => (
          <PartRow key={`${c.id}-${stage}-${p.key}`} c={c} stage={stage} part={p} ctx={ctx} similar={simHere} mostCommon={maxHits > 0 && hits[i] === maxHits} weak={weak} readOnly={closed} />
        ))}
        {otherLessons.length > 0 && (
          <div className="part">
            <div className="part-left">
              <span />
              <b>Other things to check</b>
            </div>
            <div className="part-right">
              {otherLessons.map((l) => (
                <div className="sticky lesson" key={l.id}>
                  <b>{l.text}</b>
                  <span>{l.why}</span>
                  <span className="meta">
                    {l.id} · seen on {l.src}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <StageTickets c={c} stage={stage} parts={parts} readOnly={closed} />

        <div className="stage-nav">
          {stage > 1 ? <button onClick={() => setStage(stage - 1)}>← {STAGES[stage - 1]}</button> : <span />}
          {stage === c.stage && c.stage < 6 ? (
            <button className="pri" onClick={advance} title={`Recorded as done by ${me} on ${today()}`}>
              {stage < 5 ? `${STAGES[stage]} done: move to ${STAGES[stage + 1]} →` : "Fund admin export done: close the case ✓"}
            </button>
          ) : stage < 5 ? (
            <button onClick={() => setStage(stage + 1)}>{STAGES[stage + 1]} →</button>
          ) : (
            <span />
          )}
        </div>
      </section>

      <LooseEmails c={c} />
      <CaseBrief c={c} open={briefOpen} onClose={() => setBriefOpen(false)} />
    </div>
  );
}
