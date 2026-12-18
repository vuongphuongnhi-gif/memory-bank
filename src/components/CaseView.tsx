import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import { PARTS, STAGES, STAGE_HINTS, fmtDate } from "../lib/stages";
import { hasCloseMatches, isActive, lessonPart, lessonsFor, needsNow, partContext, partInfo, quietDays, similarCases, similarForStage, stickiesFor, ticketStage, whatsNew } from "../lib/memory";
import { PartRow, StageTip, partAnchor } from "./PartRow";
import { LooseEmails, StageTickets } from "./Tickets";
import { CaseBrief } from "./CaseBrief";
import { CaseLink, PeekCase, PeekProvider } from "./Peek";
import { T } from "./Term";
import type { Case } from "../lib/types";

const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The first thing on an open case: what needs the owner now, each one click away. */
function NeedsNow({ c, onGo }: { c: Case; onGo: (stage: number, id: string) => void }) {
  const { data } = useStore();
  const n = needsNow(data, c);
  const shown = n.open.slice(0, 4);
  const empty = !n.open.length && !n.risky && !n.loose;
  return (
    <section className="needs" aria-labelledby="needs-h">
      <h2 id="needs-h">Needs you now</h2>
      {empty ? (
        <p className="sm">Nothing open. Review the parts of {STAGES[n.stage]} below, then move to the next stage.</p>
      ) : (
        <ul>
          {shown.map((t) => {
            const q = quietDays(data, t);
            return (
              <li className="need prob" key={t.id}>
                <span className="need-kind">Open problem</span>
                <span className="need-text">
                  <b>
                    <T>{t.title}</T>
                  </b>
                  <span className="mut">
                    {STAGES[ticketStage(t)]} · with {t.to ?? t.by}
                    {q >= 7 ? ` · quiet ${q} days` : ""}
                  </span>
                </span>
                <button className="sec" onClick={() => onGo(ticketStage(t), `ticket-${t.id}`)} aria-label={`Go to problem: ${t.title}`}>
                  Go<span className="go-long"> to problem</span>
                </button>
              </li>
            );
          })}
          {n.open.length > shown.length && <li className="need more sm mut">and {n.open.length - shown.length} more open problems in the stages below</li>}
          {n.risky && (
            <li className="need risk">
              <span className="need-kind">Watch</span>
              <span className="need-text">
                <b>{n.risky.part.label}</b>
                <span className="mut">
                  {n.risky.hits ? `Went wrong on ${n.risky.hits} of ${n.risky.of} similar cases` : "The team has no memory of this yet"} · {STAGES[n.stage]}
                </span>
              </span>
              <button className="sec" onClick={() => onGo(n.stage, partAnchor(n.stage, n.risky!.part.key))} aria-label={`Go to part: ${n.risky.part.label}`}>
                Go<span className="go-long"> to part</span>
              </button>
            </li>
          )}
          {n.loose > 0 && (
            <li className="need mail">
              <span className="need-kind">Emails</span>
              <span className="need-text">
                <b>
                  {n.loose} email{n.loose > 1 ? "s" : ""} not on a problem yet
                </b>
                <span className="mut">File them so the next case can find them</span>
              </span>
              <button className="sec" onClick={() => onGo(0, "loose-emails")} aria-label="Go to the emails not on a problem yet">
                Go<span className="go-long"> to emails</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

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
  const goTo = (s: number, id: string) => {
    if (s) setStage(s);
    setGuard(false);
    setJump(id);
  };

  const similar = similarCases(data, c);
  const simHere = similarForStage(similar, c, stage);
  const ctx = partContext(data, c, similar);
  const parts = PARTS[stage];
  const checks = data.checks[c.id] ?? {};
  const news = whatsNew(data, c, { closed });
  const weak = !hasCloseMatches(data, c);

  const rows = parts.map((p) => ({ p, info: partInfo(data, c, stage, p.key, simHere, weak) }));
  const maxHits = Math.max(0, ...rows.map((r) => r.info.hits.length));
  const attention = rows.filter((r) => r.info.level !== "safe");
  const safe = rows.filter((r) => r.info.level === "safe");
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

          {!closed && <NeedsNow c={c} onGo={goTo} />}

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
          <p className="similar">
            <span>
              Compared with {similar.length} similar {closed ? "closed" : "past"} cases:
            </span>{" "}
            {similar.map((x) => (
              <CaseLink key={x.id} id={x.id} label={x.client} />
            ))}
            <span className="mut"> Similar means the same law firm, fund admin, client, fund type or domicile. Click a case to see what happened on it.</span>
          </p>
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
                  {open ? <span className="open-n"> · {open} open</span> : ""}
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

          {attention.map(({ p, info }) => (
            <PartRow key={p.key} c={c} stage={stage} part={p} ctx={ctx} info={info} of={simHere.length} mostCommon={maxHits > 0 && info.hits.length === maxHits} readOnly={closed} />
          ))}
          {safe.length > 0 && (
            <div className="safe-group">
              <h3>
                No past problems <span className="mut">({safe.length})</span>
              </h3>
              {safe.map(({ p, info }) => (
                <PartRow key={p.key} c={c} stage={stage} part={p} ctx={ctx} info={info} of={simHere.length} mostCommon={false} readOnly={closed} compact />
              ))}
            </div>
          )}
          {otherLessons.length > 0 && (
            <div className="part watch other">
              <b className="pname">Other things to check</b>
              <div className="part-right">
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
            </div>
          )}
          {!closed && <StageTip key={`tip-${stage}`} c={c} stage={stage} parts={parts} />}

          <StageTickets key={`tk-${stage}`} c={c} stage={stage} parts={parts} readOnly={closed} />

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

        <LooseEmails c={c} />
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
