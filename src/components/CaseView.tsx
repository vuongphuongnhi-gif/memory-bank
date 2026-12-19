import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import { PARTS, STAGES, STAGE_HINTS, fmtDate } from "../lib/stages";
import { hasCloseMatches, isActive, lessonPart, lessonsFor, partContext, partInfo, partOf, similarCases, similarForStage, stickiesFor, ticketStage, whatsNew } from "../lib/memory";
import { PartRow } from "./PartRow";
import { LooseEmails, StageTickets } from "./Tickets";
import { CaseBrief } from "./CaseBrief";
import { CaseLink, PeekCase, PeekProvider } from "./Peek";
import { T } from "./Term";
import type { Case } from "../lib/types";

const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function CaseView({ c, onCases, back, onBack, onOpenCase }: { c: Case; onCases: () => void; back: Case | null; onBack: () => void; onOpenCase: (id: string) => void }) {
  const { data, me, updateCase } = useStore();
  const closed = c.stage === 6;
  const [stage, setStage] = useState(Math.min(c.stage, 5));
  useEffect(() => setStage(Math.min(c.stage, 5)), [c.stage]);
  const [briefOpen, setBriefOpen] = useState(false);
  const [guard, setGuard] = useState(false);
  const [undo, setUndo] = useState<{ from: number; to: number } | null>(null);
  const [jump, setJump] = useState<string | null>(null);
  const [peekId, setPeekId] = useState<string | null>(null);
  // One part open at a time: the page stays short and you click into the part you want.
  const [openPart, setOpenPart] = useState<string | null>(null);
  useEffect(() => setOpenPart(null), [stage]);

  // After a stage change, scroll to what the person asked for once the new stage is on screen.
  useEffect(() => {
    if (!jump) return;
    const el = document.getElementById(jump);
    if (el) {
      if (el instanceof HTMLDetailsElement) el.open = true;
      el.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" });
      el.focus({ preventScroll: true });
    }
    setJump(null);
  }, [jump, stage]);

  const similar = similarCases(data, c);
  const simHere = similarForStage(similar, c, stage);
  const ctx = partContext(data, c, similar);
  const parts = PARTS[stage];
  const checks = data.checks[c.id] ?? {};
  const news = whatsNew(data, c, { closed });
  const weak = !hasCloseMatches(data, c);

  const rows = parts.map((p) => ({ p, info: partInfo(data, c, stage, p.key, simHere, weak) }));
  const maxHits = Math.max(0, ...rows.map((r) => r.info.hits.length));
  // Parts that need a look, most urgent first: an open problem, then how often it went wrong, then notes.
  // On a closed case, a part this case had a problem on always shows, so its record can be opened.
  const ownProblems = (key: string) => data.tickets.filter((t) => t.case === c.id && ticketStage(t) === stage && partOf(t) === key).length;
  const attention = rows
    .filter((r) => r.info.level !== "safe" || (closed && ownProblems(r.p.key) > 0))
    .sort(
      (a, b) =>
        (closed ? ownProblems(b.p.key) - ownProblems(a.p.key) : 0) ||
        b.info.openHere.length - a.info.openHere.length ||
        b.info.ratio - a.info.ratio ||
        b.info.stickies.length - a.info.stickies.length,
    );
  const startKey = !closed && stage === c.stage ? attention.find((r) => !checks[`${stage}|${r.p.key}`])?.p.key : undefined;
  const safe = rows.filter((r) => !attention.includes(r));
  const keys = new Set(parts.map((p) => p.key));
  const otherLessons = lessonsFor(data, c).filter((l) => l.stage === stage && !keys.has(lessonPart(l)));
  const reviewed = parts.filter((p) => checks[`${stage}|${p.key}`]);
  const unreviewed = parts.filter((p) => !checks[`${stage}|${p.key}`]);
  const openHere = data.tickets.filter((t) => t.case === c.id && ticketStage(t) === stage && t.status === "Open");

  const move = () => {
    const from = c.stage;
    const to = from + 1;
    updateCase(c.id, { stage: to });
    setUndo({ from, to });
    setGuard(false);
    if (to <= 5) setStage(to);
    setJump("stage-top");
  };
  const tryMove = () => (stage === 5 || unreviewed.length || openHere.length ? setGuard(true) : move());
  const undoMove = () => {
    if (!undo) return;
    updateCase(c.id, { stage: undo.from });
    setStage(undo.from);
    setUndo(null);
  };

  const stepInfo = (s: number) => {
    const nNotes = PARTS[s].reduce((n, p) => n + stickiesFor(data, c, s, p.key).length, 0);
    const open = data.tickets.filter((t) => t.case === c.id && ticketStage(t) === s && t.status === "Open").length;
    const status = closed || s < c.stage ? "Done" : s === c.stage ? "You are here" : "Not started";
    return { nNotes, open, status };
  };

  return (
    <PeekProvider value={{ peek: setPeekId, current: c.id }}>
      <div className="case-view">
        <header className="case-head">
          {back && (
            <p className="back-bar">
              <button className="link" onClick={onBack}>
                ← Back to {back.id} {back.client} {back.fund}
              </button>
            </p>
          )}
          <div className="crumb-row">
            <nav className="crumb" aria-label="Breadcrumb">
              <button className="link" onClick={onCases}>
                Cases
              </button>{" "}
              / <span className="cid">{c.id}</span>
            </nav>
            <button className="sec" onClick={() => setBriefOpen(true)}>
              Case brief
            </button>
          </div>
          <h1>
            {c.client} <em>{c.fund}</em>
          </h1>
          <dl className="facts">
            <div>
              <dt>Owner</dt>
              <dd>
                {c.owner}
                {!isActive(data, c.owner) && <span className="mut"> (has left)</span>}
              </dd>
            </div>
            {c.ftype && (
              <div>
                <dt>Fund type</dt>
                <dd>{c.ftype}</dd>
              </div>
            )}
            <div>
              <dt>Law firm</dt>
              <dd>{c.law}</dd>
            </div>
            <div>
              <dt>Fund admin</dt>
              <dd>{c.admin}</dd>
            </div>
            <div>
              <dt>Domicile</dt>
              <dd>{c.dom.join(", ")}</dd>
            </div>
            <div>
              <dt>First close</dt>
              <dd>{fmtDate(c.close)}</dd>
            </div>
            {closed && c.days ? (
              <div>
                <dt>Took</dt>
                <dd>
                  {c.days} working days, {c.rounds} review rounds, {c.nigo} <T>NIGO</T> returns
                </dd>
              </div>
            ) : null}
          </dl>

          {news.length > 0 && (
            <div className={"box " + (closed ? "was" : "news")}>
              <span className="label">{closed ? "What was new on this case" : "New this time"}</span>
              {news.join(" · ")}
            </div>
          )}
          {closed && (
            <p className="box was sm">
              <span className="label">Closed case: read only</span>
              This is the record of what went wrong and what fixed it. It feeds the notes on new cases, so problems can only be reported on open cases.
            </p>
          )}
          {weak && !closed && (
            <p className="box was sm">
              <span className="label">No close matches</span>
              Nothing in the past is very like this case, so the counts come from the nearest cases and are rough. Blue notes say what to ask first.
            </p>
          )}
          <details className="similar">
            <summary>
              Compared with {similar.length} similar {closed ? "closed" : "past"} case{similar.length === 1 ? "" : "s"}
              {similar.length > 0 && similar.length < 5 && !weak ? " (few, so the counts are rough)" : ""}
            </summary>
            <p className="sm mut">Similar means the same law firm, fund admin, client, fund type or domicile. Click a case to see what happened on it.</p>
            <p className="chips">
              {similar.map((x) => (
                <CaseLink key={x.id} id={x.id} label={x.client} />
              ))}
            </p>
          </details>
        </header>

        <nav className="steps" aria-label="Stages">
          {[1, 2, 3, 4, 5].map((s) => {
            const { nNotes, open, status } = stepInfo(s);
            return (
              <button key={s} className="step" aria-current={s === stage ? "step" : undefined} onClick={() => setStage(s)}>
                <b>
                  {s}. {STAGES[s]}
                </b>
                <span className={status === "You are here" ? "here" : ""}>{status}</span>
                <span>
                  {nNotes} note{nNotes === 1 ? "" : "s"}
                  {open ? <span className="open-n"> · {open} open problem{open > 1 ? "s" : ""}</span> : ""}
                </span>
              </button>
            );
          })}
        </nav>
        <label className="stage-pick">
          Stage
          <select value={stage} onChange={(e) => setStage(Number(e.target.value))}>
            {[1, 2, 3, 4, 5].map((s) => {
              const { nNotes, open, status } = stepInfo(s);
              return (
                <option key={s} value={s}>
                  {s} of 5: {STAGES[s]} ({status.toLowerCase()}, {nNotes} notes{open ? `, ${open} open` : ""})
                </option>
              );
            })}
          </select>
        </label>

        <section className="stage" aria-labelledby="stage-title">
          <div id="stage-top" tabIndex={-1} />
          {undo && (
            <div className="undo" role="status">
              <span>
                {undo.to === 6 ? "Case closed." : `Moved to ${STAGES[undo.to]}.`} Recorded as done by {me}.
              </span>
              <button className="link" onClick={undoMove}>
                Undo
              </button>
              <button className="link" onClick={() => setUndo(null)}>
                Dismiss
              </button>
            </div>
          )}
          <div className="stage-head">
            <div>
              <h2 id="stage-title">
                {stage}. {STAGES[stage]}
              </h2>
              <p className="sm mut">
                <T>{STAGE_HINTS[stage]}</T>
                {stage === 3 && ` · At this stage, similar means the same law firm: ${simHere.length ? `${simHere.length} past case${simHere.length > 1 ? "s" : ""} with ${c.law}` : `none with ${c.law}`}.`}
              </p>
            </div>
            {!closed && (
              <div className="progress">
                <span className="sm">
                  {reviewed.length} of {parts.length} parts reviewed
                </span>
                <span className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={parts.length} aria-valuenow={reviewed.length} aria-label="Parts reviewed">
                  <i style={{ width: `${(reviewed.length / parts.length) * 100}%` }} />
                </span>
              </div>
            )}
          </div>

          {attention.length > 0 && <p className="sm mut parts-hint">Open a part to see its problems, what went wrong on similar cases and what fixed it.</p>}
          {attention.map(({ p, info }) => (
            <PartRow
              key={p.key}
              c={c}
              stage={stage}
              part={p}
              parts={parts}
              ctx={ctx}
              info={info}
              of={simHere.length}
              mostCommon={maxHits > 0 && info.hits.length === maxHits}
              startHere={p.key === startKey}
              readOnly={closed}
              open={openPart === p.key}
              onToggle={() => setOpenPart(openPart === p.key ? null : p.key)}
            />
          ))}
          {safe.length > 0 && (
            <div className="safe-group">
              <h3>
                No past problems <span className="mut">({safe.length})</span>
              </h3>
              {safe.map(({ p, info }) => (
                <PartRow key={p.key} c={c} stage={stage} part={p} parts={parts} ctx={ctx} info={info} of={simHere.length} mostCommon={false} startHere={false} readOnly={closed} open={false} onToggle={() => {}} compact />
              ))}
            </div>
          )}
          {otherLessons.length > 0 && (
            <details className="other-things">
              <summary>Other things to check at this stage ({otherLessons.length})</summary>
              <div className="other-list">
                {otherLessons.map((l) => (
                  <div className="sticky lesson" key={l.id} title={l.id}>
                    <span className="tag">Team lesson</span>
                    <b>
                      <T>{l.text}</T>
                    </b>
                    <span>
                      <T>{l.why}</T>
                    </span>
                    <span className="meta">Seen on {l.src}</span>
                  </div>
                ))}
              </div>
            </details>
          )}
          <StageTickets key={`tk-${stage}`} c={c} stage={stage} parts={parts} readOnly={closed} />
          {!closed && <LooseEmails c={c} />}

          <div className="stage-nav">
            {stage > 1 ? <button onClick={() => setStage(stage - 1)}>← See {STAGES[stage - 1]}</button> : <span />}
            {stage === c.stage && !closed ? (
              guard ? null : (
                <button className="pri" onClick={tryMove}>
                  {stage < 5 ? `Done: move to ${STAGES[stage + 1]} →` : "Done: close the case"}
                </button>
              )
            ) : stage < 5 ? (
              <button onClick={() => setStage(stage + 1)}>See {STAGES[stage + 1]} →</button>
            ) : (
              <span />
            )}
          </div>
          {guard && (
            <div className="guard" role="alert">
              <b>{stage === 5 ? "Close the case?" : `Move to ${STAGES[stage + 1]}?`}</b>
              {unreviewed.length > 0 && (
                <p>
                  {unreviewed.length} of {parts.length} parts not reviewed yet: {unreviewed.map((p) => p.label).join(", ")}.
                </p>
              )}
              {openHere.length > 0 && (
                <p>
                  {openHere.length} open problem{openHere.length > 1 ? "s" : ""} at this stage: {openHere.map((t) => t.title).join("; ")}.
                </p>
              )}
              {stage === 5 && <p>A closed case becomes a read-only record. Its problems and fixes start showing as notes on similar cases.</p>}
              <div className="row">
                <button className="pri" onClick={move}>
                  {stage === 5 ? "Close the case" : unreviewed.length || openHere.length ? "Move anyway" : "Move"}
                </button>
                <button onClick={() => setGuard(false)} autoFocus>
                  Stay on {STAGES[stage]}
                </button>
              </div>
            </div>
          )}
        </section>

        <CaseBrief c={c} open={briefOpen} onClose={() => setBriefOpen(false)} />
        <PeekCase
          id={peekId}
          from={c}
          stage={stage}
          onClose={() => setPeekId(null)}
          onOpen={(id) => {
            setPeekId(null);
            onOpenCase(id);
          }}
        />
      </div>
    </PeekProvider>
  );
}
