import { useEffect, useId, useRef } from "react";
import { GLOSSARY, MORE_TERMS, splitTerms } from "../lib/glossary";

/** A term with a short explanation that shows on hover, tap or keyboard focus. */
function Term({ t }: { t: string }) {
  const id = useId();
  return (
    <span className="term" tabIndex={0} aria-describedby={id}>
      {t}
      <span role="tooltip" id={id} className="term-tip">
        {GLOSSARY[t]}
      </span>
    </span>
  );
}

/** Text with the glossary terms in it explained. Use for plain text only, not inside labels or buttons. */
export function T({ children }: { children?: string | null }) {
  if (!children) return null;
  return <>{splitTerms(children).map((p, i) => (p.term ? <Term key={i} t={p.term} /> : p.text))}</>;
}

/** The full list of terms, opened from "Words we use". */
export function Glossary({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const all = { ...MORE_TERMS, ...GLOSSARY };
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="gl-title">
      <div className="glossary">
        <div className="title-row">
          <h2 id="gl-title">Words we use</h2>
          <button className="pri" onClick={onClose}>
            Close
          </button>
        </div>
        <dl>
          {Object.keys(all)
            .sort((a, b) => a.localeCompare(b))
            .map((k) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{all[k]}</dd>
              </div>
            ))}
        </dl>
      </div>
    </dialog>
  );
}
