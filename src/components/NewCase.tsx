import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { FUND_NUMBERS, FUND_TYPES, fmtDate, fundName, splitFundName, today } from "../lib/stages";
import { clientDefaults, hotspots, nextFundNumber, nextId, routeCase, whatsNew } from "../lib/memory";
import type { Case } from "../lib/types";

const BLANK = { client: "", series: "Fund", number: "I", ftype: "", law: "", tpl: "", admin: "", dom: [] as string[], veh: 1, inv: "", close: "" };

/** Marks a required field; screen readers get "required" from the field itself. */
const Req = () => (
  <span className="req" aria-hidden="true">
    {" "}*
  </span>
);

/** Dialog for a new case. Shows who it will go to and what to watch for before it is saved. */
export function NewCase({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { data, me, saveCase } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const [f, setF] = useState(BLANK);
  const [err, setErr] = useState("");
  const [otherDom, setOtherDom] = useState("");
  const [extraDoms, setExtraDoms] = useState<string[]>([]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setF(BLANK);
      setErr("");
      setOtherDom("");
      setExtraDoms([]);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const uniq = (k: "client" | "law" | "admin" | "tpl") => [...new Set(data.cases.map((c) => c[k]).filter(Boolean))].sort();
  const seriesList = [...new Set(data.cases.map((c) => splitFundName(c.fund).series))].sort();
  const doms = [...new Set([...data.cases.flatMap((c) => c.dom), ...extraDoms])].sort();
  const addDom = () => {
    const v = otherDom.trim().replace(/\s+/g, " ");
    if (!v) return;
    const known = doms.find((d) => d.toLowerCase() === v.toLowerCase()) ?? v;
    if (!doms.includes(known)) setExtraDoms((x) => [...x, known]);
    setF((x) => (x.dom.includes(known) ? x : { ...x, dom: [...x.dom, known] }));
    setOtherDom("");
  };
  const set = (k: keyof typeof BLANK, v: string | number | string[]) => setF((x) => ({ ...x, [k]: v }));

  // A known client: pre-fill the fund series, the next fund number and the fund type from their last fund.
  const setClient = (client: string) => {
    const known = clientDefaults(data, client.trim());
    setF((x) => (known ? { ...x, client, series: known.series, ftype: known.ftype, number: nextFundNumber(data, client.trim(), known.series) } : { ...x, client }));
  };
  const setSeries = (series: string) => setF((x) => ({ ...x, series, number: clientDefaults(data, x.client.trim()) ? nextFundNumber(data, x.client.trim(), series) : x.number }));

  const name = fundName(f.series, f.number);
  const taken = data.cases.some((c) => c.client.toLowerCase() === f.client.trim().toLowerCase() && c.fund.toLowerCase() === name.toLowerCase());
  const draft: Case = {
    id: "new",
    client: f.client.trim(),
    fund: name,
    ftype: f.ftype,
    law: f.law.trim(),
    tpl: f.tpl.trim(),
    admin: f.admin.trim(),
    dom: f.dom,
    struct: f.veh > 1 ? "Parallel" : "Standalone",
    veh: f.veh,
    inv: f.inv ? Number(f.inv) : null,
    owner: "",
    opened: today(),
    close: f.close,
    stage: 1,
  };
  const route = draft.law && draft.admin ? routeCase(data, draft) : null;
  const preview = route ? { ...draft, owner: route.to } : null;

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.client || !draft.law || !draft.admin || !draft.close || !draft.ftype) return setErr("Fill in client, fund type, law firm, fund admin and first close.");
    if (taken) return setErr(`${draft.client} ${name} already exists. Pick the next fund number.`);
    if (!draft.dom.length) return setErr("Pick at least one domicile.");
    const id = nextId(data.cases.map((c) => c.id), "C-");
    saveCase({ ...draft, id, owner: route!.to, ownerWhy: route!.why, createdBy: me });
    onCreated(id);
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="nc-title">
      <form className="new-case" onSubmit={create}>
        <h2 id="nc-title">New case</h2>
        <p className="sm mut" style={{ margin: 0 }}>
          Fields marked <span className="req">*</span> are needed.
        </p>
        <datalist id="dl-client">{uniq("client").map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="dl-series">{seriesList.map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="dl-law">{uniq("law").map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="dl-admin">{uniq("admin").map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="dl-tpl">{uniq("tpl").map((v) => <option key={v} value={v} />)}</datalist>
        <div className="two">
          <label>
            <span>
              Client
              <Req />
            </span>
            <input list="dl-client" maxLength={120} value={f.client} onChange={(e) => setClient(e.target.value)} required />
          </label>
          <label>
            <span>
              Fund type
              <Req />
            </span>
            <select value={f.ftype} onChange={(e) => set("ftype", e.target.value)} required>
              <option value="">Choose a type</option>
              {FUND_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Fund series
            <input list="dl-series" maxLength={80} value={f.series} onChange={(e) => setSeries(e.target.value)} placeholder="e.g. Fund, Credit, Asia Fund" />
          </label>
          <label>
            Fund number
            <select value={f.number} onChange={(e) => set("number", e.target.value)}>
              <option value="">No number</option>
              {FUND_NUMBERS.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <p className={"sm " + (taken ? "err" : "mut")} style={{ margin: 0 }}>
          Fund name: <b>{name}</b>
          {taken ? " already exists for this client" : ""}
        </p>
        <div className="two">
          <label>
            <span>
              Law firm
              <Req />
            </span>
            <input list="dl-law" maxLength={120} value={f.law} onChange={(e) => set("law", e.target.value)} required />
          </label>
          <label>
            <span>
              Fund admin
              <Req />
            </span>
            <input list="dl-admin" maxLength={120} value={f.admin} onChange={(e) => set("admin", e.target.value)} required />
          </label>
          <label>
            <span>
              Target first close
              <Req />
              {f.close && <span className="date-echo"> {fmtDate(f.close)}</span>}
            </span>
            <input type="date" value={f.close} onChange={(e) => set("close", e.target.value)} required />
          </label>
        </div>
        <fieldset>
          <legend>
            Domicile
            <Req />
          </legend>
          <div className="checks">
            {doms.map((d) => (
              <label key={d} className="tick">
                <input type="checkbox" checked={f.dom.includes(d)} onChange={(e) => set("dom", e.target.checked ? [...f.dom, d] : f.dom.filter((x) => x !== d))} /> {d}
              </label>
            ))}
          </div>
          <div className="other-dom">
            <label>
              Other domicile
              <input
                maxLength={60}
                value={otherDom}
                onChange={(e) => setOtherDom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addDom();
                  }
                }}
                placeholder="e.g. Ireland"
              />
            </label>
            <button type="button" onClick={addDom} disabled={!otherDom.trim()}>
              Add
            </button>
          </div>
        </fieldset>
        <details className="more-details">
          <summary>More details (optional)</summary>
          <div className="two">
          <label>
            Template
            <input list="dl-tpl" maxLength={120} value={f.tpl} onChange={(e) => set("tpl", e.target.value)} />
          </label>
          <label>
            Vehicles
            <input type="number" min={1} max={20} value={f.veh} onChange={(e) => set("veh", Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
          </label>
          <label>
            Investors (approx.)
            <input type="number" min={1} value={f.inv} onChange={(e) => set("inv", e.target.value === "" ? "" : String(Math.max(1, Math.round(Number(e.target.value)) || 1)))} placeholder="Leave blank if not known" />
          </label>
          </div>
        </details>

        <div className="route">
          {route && preview ? (
            <>
              Goes to <b>{route.to}</b> <span className="mut">({route.why})</span>
              {whatsNew(data, preview).length > 0 && (
                <p className="sm">
                  <b className="amber">New this time:</b> {whatsNew(data, preview).join(" · ")}
                </p>
              )}
              <p className="sm">
                <b>Watch out for</b>
              </p>
              <ul className="sm">
                {hotspots(data, preview)
                  .filter((h) => h.label)
                  .map((h) => (
                    <li key={h.stage}>
                      Stage {h.stage}: {h.label} went wrong on {h.hits} of {h.of} similar cases
                    </li>
                  ))}
              </ul>
            </>
          ) : (
            <span className="mut">Fill in the law firm and fund admin to see who it goes to and what to watch out for.</span>
          )}
        </div>
        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
        <div className="row">
          <button className="pri" type="submit">
            Create case
          </button>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
