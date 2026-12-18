import { createContext, useContext, useEffect, useRef } from "react";
import { useStore } from "../lib/store";
import { PARTS, STAGES, fmtDate } from "../lib/stages";
import { getCase, isActive, isProblem, partOf, ticketStage, ticketsOf, whatsNew } from "../lib/memory";
import { T } from "./Term";
import type { Case, Ticket } from "../lib/types";

/**
 * Clicking another case from inside a case opens it in a panel first, so you keep your place (and any half-written
 * problem or tip). "Open full case" is still there for when you really want to go.
 */
const PeekContext = createContext<{ peek: (id: string) => void; current: string }>({ peek: () => {}, current: "" });
export const PeekProvider = PeekContext.Provider;

/** A link to another case. A plain click opens the panel; Ctrl, Cmd or middle click still opens it in a new tab. */
export function CaseLink({ id, label }: { id: string; label?: string }) {
  const { peek, current } = useContext(PeekContext);
  if (id === current) {
    return (
      <span className="self-id" title="The case you are on">
        {id}
      </span>
    );
  }
  return (
    <a
      className="src"
      href={`#${id}`}
      aria-haspopup="dialog"
      aria-label={`See what happened on case ${id}${label ? `, ${label}` : ""}`}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        peek(id);
      }}
    >
      {id}
    </a>
  );
}

/** What two cases have in common, in the order that counts for similarity. */
function inCommon(a: Case, b: Case): string[] {
  const out: string[] = [];
  if (a.law === b.law) out.push(`same law firm (${b.law})`);
  if (a.admin === b.admin) out.push(`same fund admin (${b.admin})`);
  if (a.client === b.client) out.push("same client");
  if (a.ftype && a.ftype === b.ftype) out.push(`same fund type (${b.ftype})`);
  for (const d of b.dom.filter((x) => a.dom.includes(x))) out.push(`also in ${d}`);
  if (a.struct === b.struct) out.push(`same structure (${b.struct})`);
  return out;
}

const partLabel = (t: Ticket) => PARTS[ticketStage(t)]?.find((p) => p.key === partOf(t))?.label ?? "Other";

function ProblemList({ list }: { list: Ticket[] }) {
  return (
    <ul>
      {list.map((t) => (
        <li key={t.id}>
          <span className="mut">{partLabel(t)}:</span> <b>
            <T>{t.title}</T>
          </b>
          {t.status === "Open" ? (
            <div className="hot">Still open</div>
          ) : t.fix ? (
            <div>
              What worked: <T>{t.fix}</T>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function PeekCase({ id, from, stage, onClose, onOpen }: { id: string | null; from: Case; stage: number; onClose: () => void; onOpen: (id: string) => void }) {
  const { data } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const x = id ? getCase(data, id) : undefined;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (x && !d.open) {
      d.showModal();
      // Start at the title, not on the first explained word, so no tooltip pops open.
      d.querySelector<HTMLElement>("#peek-title")?.focus();
    }
    if (!x && d.open) d.close();
  }, [x]);

  const problems = x ? ticketsOf(data, x.id).filter(isProblem) : [];
  const here = problems.filter((t) => ticketStage(t) === stage);
  const elsewhere = problems.filter((t) => ticketStage(t) !== stage).sort((a, b) => ticketStage(a) - ticketStage(b));
  const common = x ? inCommon(from, x) : [];
  const news = x ? whatsNew(data, x, { closed: x.stage === 6 }) : [];

  return (
    <dialog ref={ref} onClose={onClose} className="peek-dialog" aria-labelledby="peek-title">
      {x && (
        <div className="peek">
          <p className="sm mut">{x.stage === 6 ? "Closed case" : `Open case, at ${STAGES[x.stage]}`}</p>
          <h2 id="peek-title" tabIndex={-1}>
            {x.id} {x.client} {x.fund}
          </h2>
          <p className="sm">
            Owner {x.owner}
            {!isActive(data, x.owner) && " (has left)"} · first close {fmtDate(x.close)}
            {x.stage === 6 && x.days ? (
              <>
                {" "}
                · took {x.days} working days, {x.rounds} review rounds, {x.nigo} <T>NIGO</T> returns
              </>
            ) : null}
          </p>
          <p className="sm mut">
            {[x.ftype, x.law, x.admin, x.dom.join(", ")].filter(Boolean).join(" · ")}
          </p>
          {common.length > 0 && (
            <p className="sm">
              <b>Like {from.id}:</b> {common.join(", ")}.
            </p>
          )}
          {news.length > 0 && (
            <p className="sm">
              <b>{x.stage === 6 ? "What was new on it:" : "New on it:"}</b> {news.join(" · ")}
            </p>
          )}

          <h3>
            At {STAGES[stage]}
            <span className="mut"> (the stage you are looking at)</span>
          </h3>
          {here.length ? <ProblemList list={here} /> : <p className="sm mut">No problems at this stage.</p>}

          {elsewhere.length > 0 && (
            <details>
              <summary>
                Problems at other stages ({elsewhere.length})
              </summary>
              {[1, 2, 3, 4, 5]
                .filter((s) => s !== stage && elsewhere.some((t) => ticketStage(t) === s))
                .map((s) => (
                  <div key={s} className="peek-stage">
                    <p className="sm">
                      <b>
                        {s}. {STAGES[s]}
                      </b>
                    </p>
                    <ProblemList list={elsewhere.filter((t) => ticketStage(t) === s)} />
                  </div>
                ))}
            </details>
          )}

          <div className="row">
            <button className="pri" onClick={onClose}>
              Back to {from.id}
            </button>
            <button className="sec" onClick={() => onOpen(x.id)}>
              Open full case
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
