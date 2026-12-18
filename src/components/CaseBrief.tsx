import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { PARTS, STAGES, fmtDate } from "../lib/stages";
import { problemsAt, similarCases, similarForStage, stickiesFor, ticketStage, whatsNew } from "../lib/memory";
import type { Case } from "../lib/types";

/**
 * A one-page brief of a case: what is new, how similar cases went, and for each stage the part that most often
 * goes wrong and the notes to act on. Every point names the cases it came from, so it can be checked.
 */
export function CaseBrief({ c, open, onClose }: { c: Case; open: boolean; onClose: () => void }) {
  const { data, me } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setCopied(false);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const sim = similarCases(data, c);
  const done = sim.filter((x) => x.days);
  const avg = (k: "days" | "rounds" | "nigo") => (done.length ? Math.round((done.reduce((n, x) => n + (x[k] ?? 0), 0) / done.length) * 10) / 10 : null);
  const stages = [1, 2, 3, 4, 5].map((s) => {
    const simS = similarForStage(sim, c, s);
    const parts = PARTS[s].map((p) => ({ p, hits: problemsAt(data, simS, s, p.key) })).sort((a, b) => b.hits.length - a.hits.length);
    const top = parts[0] && parts[0].hits.length ? parts[0] : null;
    const notes = PARTS[s].flatMap((p) => stickiesFor(data, c, s, p.key).map((n) => ({ ...n, part: p.label })));
    const open = data.tickets.filter((t) => t.case === c.id && ticketStage(t) === s && t.status === "Open");
    return { s, simS, top, notes, open };
  });

  const text = [
    `CASE BRIEF: ${c.id} ${c.client} ${c.fund}`,
    `${c.ftype} · ${c.law} · ${c.admin} · ${c.dom.join(", ")} · ${c.veh} vehicle(s) · first close ${fmtDate(c.close)} · owner ${c.owner}`,
    "",
    `${c.stage === 6 ? "What was new" : "New this time"}: ${whatsNew(data, c, { closed: c.stage === 6 }).join("; ") || "nothing new"}`,
    `Similar past cases: ${sim.map((x) => x.id).join(", ")}${avg("days") ? ` (on average ${avg("days")} working days, ${avg("rounds")} review rounds, ${avg("nigo")} NIGO returns)` : ""}`,
    "",
    ...stages.flatMap((st) => [
      `${st.s}. ${STAGES[st.s].toUpperCase()}`,
      st.top ? `  Most often goes wrong: ${st.top.p.label} (${st.top.hits.length} of ${st.simS.length} similar cases: ${st.top.hits.map((h) => h.case.id).join(", ")})` : "  No problems on similar cases",
      ...st.notes.map((n) => `  - ${n.label}, ${n.part}: ${n.title}${n.sources.length ? ` [${n.sources.join(", ")}]` : ""}`),
      ...st.open.map((t) => `  ! Open: ${t.title} (with ${t.to ?? t.by})`),
      "",
    ]),
    `Prepared by ${me} from the Memory Bank. Sample data.`,
  ].join("\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} className="brief-dialog" aria-labelledby="brief-title">
      <div className="brief">
        <div className="row no-print" style={{ justifyContent: "flex-end", marginTop: 0 }}>
          <button onClick={copy}>{copied ? "Copied ✓" : "Copy as text"}</button>
          <button onClick={() => window.print()}>Print or save as PDF</button>
          <button className="pri" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="sm mut">Case brief</p>
        <h2 id="brief-title">
          {c.id} {c.client} {c.fund}
        </h2>
        <p className="sm">
          {c.ftype} · {c.law} · {c.admin} · {c.dom.join(", ")} · {c.veh} vehicle{c.veh > 1 ? "s" : ""} · first close {fmtDate(c.close)} · owner {c.owner}
        </p>
        <p className="sm">
          <b>{c.stage === 6 ? "What was new:" : "New this time:"}</b> {whatsNew(data, c, { closed: c.stage === 6 }).join(" · ") || "nothing new"}
        </p>
        <p className="sm">
          <b>Similar past cases:</b> {sim.map((x) => x.id).join(", ")}
          {avg("days") ? ` · on average ${avg("days")} working days, ${avg("rounds")} review rounds, ${avg("nigo")} NIGO returns` : ""}
        </p>
        {stages.map((st) => (
          <section key={st.s} className="brief-stage">
            <h3>
              {st.s}. {STAGES[st.s]}
            </h3>
            {st.top ? (
              <p className="sm">
                Most often goes wrong: <b className="hot">{st.top.p.label}</b> ({st.top.hits.length} of {st.simS.length} similar cases: {st.top.hits.map((h) => h.case.id).join(", ")})
              </p>
            ) : (
              <p className="sm mut">No problems on similar cases.</p>
            )}
            {st.notes.length > 0 && (
              <ul className="sm">
                {st.notes.map((n) => (
                  <li key={n.id + n.part}>
                    <span className="mut">
                      {n.label}, {n.part}:
                    </span>{" "}
                    {n.title}
                    {n.sources.length > 0 && <span className="mut"> [{n.sources.join(", ")}]</span>}
                  </li>
                ))}
              </ul>
            )}
            {st.open.map((t) => (
              <p className="sm hot" key={t.id}>
                Open: {t.title} (with {t.to ?? t.by})
              </p>
            ))}
          </section>
        ))}
        <p className="sm mut">
          Prepared by {me} from the Memory Bank. Every count names the cases it came from. Sample data.
        </p>
      </div>
    </dialog>
  );
}
