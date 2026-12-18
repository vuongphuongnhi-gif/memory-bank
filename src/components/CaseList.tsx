import { useState } from "react";
import { useStore } from "../lib/store";
import { STAGES, firstName } from "../lib/stages";
import { isActive, quietDays, ticketsOf } from "../lib/memory";
import type { Case } from "../lib/types";

export function CaseList({ current, onPick }: { current: string; onPick: (id: string) => void }) {
  const { data, me } = useStore();
  const [q, setQ] = useState("");
  const match = (c: Case) => !q || `${c.id} ${c.client} ${c.fund} ${c.ftype} ${c.law} ${c.admin} ${c.dom.join(" ")} ${c.owner}`.toLowerCase().includes(q.toLowerCase());
  const all = [...data.cases].sort((a, b) => b.id.localeCompare(a.id)).filter(match);
  const mine = all.filter((c) => c.stage < 6 && c.owner === me);
  const others = all.filter((c) => c.stage < 6 && c.owner !== me);
  const closed = all.filter((c) => c.stage === 6);

  const item = (c: Case) => {
    const T = ticketsOf(data, c.id);
    const open = T.filter((t) => t.status === "Open");
    const stale = open.some((t) => quietDays(data, t) >= 7);
    return (
      <li key={c.id}>
        <button className="case-item" aria-current={c.id === current ? "page" : undefined} onClick={() => onPick(c.id)}>
          <span>
            <b className="cid">{c.id}</b> {c.client}
          </span>
          <span className="sm mut">
            {firstName(c.owner)}
            {isActive(data, c.owner) ? "" : " (has left)"} · {STAGES[c.stage]}
            {open.length > 0 && (
              <>
                <span className={"dot" + (stale ? " hot" : "")} aria-hidden="true" />
                <span className="sr">, {open.length} open problem{open.length > 1 ? "s" : ""}{stale ? ", quiet for a week or more" : ""}</span>
              </>
            )}
          </span>
        </button>
      </li>
    );
  };

  const none = !!q.trim() && !all.length;

  return (
    <nav className="case-list" aria-label="Cases">
      <input type="search" placeholder="Find a case, firm or person" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a case by id, client, fund, fund type, firm, domicile or person" />
      {none ? (
        <div className="no-match" role="status">
          <p className="sm">No cases match “{q.trim()}”.</p>
          <button className="link" onClick={() => setQ("")}>
            Clear search
          </button>
        </div>
      ) : (
        <>
          <h3>My open cases ({mine.length})</h3>
          <ul>{mine.length ? mine.map(item) : <li className="sm mut empty">{q ? "None of yours match." : "None. Choose yourself under “I am” to see yours."}</li>}</ul>
          <h3>Other open cases ({others.length})</h3>
          <ul>{others.length ? others.map(item) : <li className="sm mut empty">None.</li>}</ul>
          <details open={!!q || closed.some((c) => c.id === current)}>
            <summary>
              <h3>Closed ({closed.length})</h3>
            </summary>
            <ul>{closed.map(item)}</ul>
          </details>
        </>
      )}
    </nav>
  );
}
