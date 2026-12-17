import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { today } from "../lib/stages";
import { hotspots, nextId, routeCase, whatsNew } from "../lib/memory";
import type { Case } from "../lib/types";

/** Dialog for a new case. Shows who it will go to and what to watch for before it is saved. */
export function NewCase({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { data, me, saveCase } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const blank = { client: "", fund: "", law: "", tpl: "", admin: "", dom: [] as string[], veh: 1, inv: 50, close: "" };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setF(blank);
      setErr("");
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const uniq = (k: "client" | "law" | "admin" | "tpl") => [...new Set(data.cases.map((c) => c[k]).filter(Boolean))].sort();
  const doms = [...new Set(data.cases.flatMap((c) => c.dom))].sort();
  const set = (k: keyof typeof blank, v: string | number | string[]) => setF((x) => ({ ...x, [k]: v }));

  const draft: Case = {
    id: "new",
    client: f.client.trim(),
    fund: f.fund.trim(),
    ftype: "",
    law: f.law.trim(),
    tpl: f.tpl.trim(),
    admin: f.admin.trim(),
    dom: f.dom,
    struct: f.veh > 1 ? "Parallel" : "Standalone",
    veh: f.veh,
    inv: f.inv,
    owner: "",
    opened: today(),
    close: f.close,
    stage: 1,
  };
  const ready = draft.law && draft.admin;
  const route = ready ? routeCase(data, draft) : null;
  const preview = route ? { ...draft, owner: route.to } : null;

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.client || !draft.fund || !draft.law || !draft.admin || !draft.close) return setErr("Fill in client, fund, law firm, fund admin and first close.");
    if (!draft.dom.length) return setErr("Pick at least one domicile.");
    const id = nextId(data.cases.map((c) => c.id), "C-");
    saveCase({ ...draft, id, owner: route!.to, ownerWhy: route!.why, createdBy: me });
    onCreated(id);
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="nc-title">
      <form className="new-case" onSubmit={create}>
        <h2 id="nc-title">New case</h2>
        <datalist id="dl-client">{uniq("client").map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="dl-law">{uniq("law").map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="dl-admin">{uniq("admin").map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="dl-tpl">{uniq("tpl").map((v) => <option key={v} value={v} />)}</datalist>
        <div className="two">
          <label>
            Client
            <input list="dl-client" maxLength={120} value={f.client} onChange={(e) => set("client", e.target.value)} required />
          </label>
          <label>
            Fund
            <input maxLength={120} value={f.fund} onChange={(e) => set("fund", e.target.value)} placeholder="e.g. Fund III" required />
          </label>
          <label>
            Law firm
            <input list="dl-law" maxLength={120} value={f.law} onChange={(e) => set("law", e.target.value)} required />
          </label>
          <label>
            Template
            <input list="dl-tpl" maxLength={120} value={f.tpl} onChange={(e) => set("tpl", e.target.value)} placeholder="optional" />
          </label>
          <label>
            Fund admin
            <input list="dl-admin" maxLength={120} value={f.admin} onChange={(e) => set("admin", e.target.value)} required />
          </label>
          <label>
            Target first close
            <input type="date" value={f.close} onChange={(e) => set("close", e.target.value)} required />
          </label>
          <label>
            Vehicles
            <input type="number" min={1} max={20} value={f.veh} onChange={(e) => set("veh", Math.max(1, Number(e.target.value) || 1))} />
          </label>
          <label>
            Investors (approx.)
            <input type="number" min={1} value={f.inv} onChange={(e) => set("inv", Math.max(1, Number(e.target.value) || 1))} />
          </label>
        </div>
        <fieldset>
          <legend className="sm">Domicile</legend>
          <div className="checks">
            {doms.map((d) => (
              <label key={d} className="tick">
                <input type="checkbox" checked={f.dom.includes(d)} onChange={(e) => set("dom", e.target.checked ? [...f.dom, d] : f.dom.filter((x) => x !== d))} /> {d}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="route">
          {route && preview ? (
            <>
              Goes to <b>{route.to}</b> <span className="mut">({route.why})</span>
              {whatsNew(data, preview).length > 0 && <p className="hot sm">New this time: {whatsNew(data, preview).join(" · ")}</p>}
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
