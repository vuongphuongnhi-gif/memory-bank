import { useEffect, useState } from "react";
import { useStore } from "./lib/store";
import { activeStaff, getCase } from "./lib/memory";
import { CaseList } from "./components/CaseList";
import { CaseView } from "./components/CaseView";
import { NewCase } from "./components/NewCase";

/** The case id lives in the address (#C-131) so a case can be bookmarked or sent to a colleague. */
function useHashCase(): [string, (id: string) => void] {
  const read = () => decodeURIComponent(location.hash.slice(1));
  const [id, setId] = useState(read);
  useEffect(() => {
    const on = () => setId(read());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return [id, (x: string) => (location.hash = x)];
}

export default function App() {
  const { data, me, setMe, reset, exportJson } = useStore();
  const [hashId, go] = useHashCase();
  const [newOpen, setNewOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  const fallback = data.cases.filter((c) => c.stage < 6).sort((a, b) => (a.owner === me ? -1 : 0) - (b.owner === me ? -1 : 0) || b.id.localeCompare(a.id))[0];
  const c = getCase(data, hashId) ?? fallback;

  const pick = (id: string) => {
    go(id);
    setListOpen(false);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <header className="bar">
        <div className="bar-in">
          <button className="menu" onClick={() => setListOpen(!listOpen)} aria-expanded={listOpen} aria-controls="sidebar">
            Cases
          </button>
          <b className="brand">
            <span className="tri">▲</span>Memory Bank<span className="slash">/ Case desk</span>
          </b>
          <label className="me">
            I am
            <select value={me} onChange={(e) => setMe(e.target.value)}>
              {activeStaff(data).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button className="pri light" onClick={() => setNewOpen(true)}>
            + New case
          </button>
        </div>
      </header>

      <div className="layout">
        <aside id="sidebar" className={listOpen ? "open" : ""}>
          <CaseList current={c?.id ?? ""} onPick={pick} />
          <div className="tools">
            <button className="link" onClick={exportJson}>
              Download all data (JSON)
            </button>
            {confirmReset ? (
              <span>
                Wipe your changes?{" "}
                <button
                  className="link danger"
                  onClick={() => {
                    reset();
                    setConfirmReset(false);
                  }}
                >
                  Yes, reset
                </button>{" "}
                <button className="link" onClick={() => setConfirmReset(false)}>
                  No
                </button>
              </span>
            ) : (
              <button className="link" onClick={() => setConfirmReset(true)}>
                Reset to sample data
              </button>
            )}
          </div>
        </aside>
        <main>{c ? <CaseView c={c} /> : <p>No cases yet. Click “+ New case”.</p>}</main>
      </div>

      <footer className="foot sm mut">
        All cases, people, firms and investors are made-up sample data. Your changes are saved in this browser only.
      </footer>

      <NewCase
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(id) => {
          setNewOpen(false);
          pick(id);
        }}
      />
    </>
  );
}
