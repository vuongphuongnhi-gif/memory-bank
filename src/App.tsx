import { useEffect, useRef, useState } from "react";
import { parseImport, useStore } from "./lib/store";
import { activeStaff, getCase } from "./lib/memory";
import { CaseList } from "./components/CaseList";
import { CaseView } from "./components/CaseView";
import { NewCase } from "./components/NewCase";
import { Glossary } from "./components/Term";
import type { Data } from "./lib/types";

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


/** "I am": there is no sign-in in this demo, so people pick who they are. */
function WhoAmI({ className }: { className: string }) {
  const { data, me, setMe } = useStore();
  return (
    <label className={"me " + className} title="Demo: there is no sign-in, so pick who you are">
      I am
      <select value={me} onChange={(e) => setMe(e.target.value)}>
        {activeStaff(data).map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
    </label>
  );
}

/** Download, load and reset the data. Everything is saved in this browser only, so this is how a teammate gets your changes. */
function DataTools({ onGlossary }: { onGlossary: () => void }) {
  const { reset, exportJson, importData } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, setPending] = useState<{ name: string; data: Data } | null>(null);
  const [msg, setMsg] = useState("");

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    setPending(null);
    if (!f) return;
    if (f.size > 5_000_000) return setMsg("That file is over 5 MB, which is too big for Memory Bank data.");
    const r = parseImport(await f.text());
    if ("error" in r) return setMsg(r.error);
    setMsg("");
    setPending({ name: f.name, data: r.data });
  };

  return (
    <div className="tools">
      <p className="sm mut">Your changes are saved in this browser only. To share them, download the data and have a teammate load it.</p>
      <button className="link" onClick={exportJson}>
        Download data
      </button>
      <button className="link" onClick={() => fileRef.current?.click()}>
        Load data from a file
      </button>
      <input ref={fileRef} type="file" accept="application/json,.json" className="sr" tabIndex={-1} aria-hidden="true" onChange={onFile} />
      {pending && (
        <div className="confirm-line" role="alert">
          Load {pending.name}? It replaces the data in this browser with {pending.data.cases.length} cases and {pending.data.tickets.length} problems.{" "}
          <button
            className="link"
            onClick={() => {
              importData(pending.data);
              setMsg(`Loaded ${pending.data.cases.length} cases from ${pending.name}.`);
              setPending(null);
            }}
          >
            Load
          </button>{" "}
          <button className="link" onClick={() => setPending(null)}>
            Cancel
          </button>
        </div>
      )}
      {msg && (
        <p className="sm" role="status">
          {msg}
        </p>
      )}
      {confirmReset ? (
        <div className="confirm-line" role="alert">
          Wipe your changes and go back to the sample data?{" "}
          <button
            className="link"
            onClick={() => {
              reset();
              setConfirmReset(false);
              setMsg("Back to the sample data.");
            }}
          >
            Yes, reset
          </button>{" "}
          <button className="link" onClick={() => setConfirmReset(false)}>
            No
          </button>
        </div>
      ) : (
        <button className="link" onClick={() => setConfirmReset(true)}>
          Reset to sample data
        </button>
      )}
      <button className="link" onClick={onGlossary}>
        Words we use
      </button>
    </div>
  );
}

export default function App() {
  const { data } = useStore();
  const [hashId, go] = useHashCase();
  const [newOpen, setNewOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [glossOpen, setGlossOpen] = useState(false);
  // The data tools sit in a menu in the header (in the case list on a phone); it closes on Escape or a click outside.
  const menuRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const m = menuRef.current;
      if (!m?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !m.contains(e.target as Node)) m.open = false;
    };
    addEventListener("keydown", close);
    addEventListener("click", close);
    return () => {
      removeEventListener("keydown", close);
      removeEventListener("click", close);
    };
  }, []);
  const openGlossary = () => {
    if (menuRef.current) menuRef.current.open = false;
    setGlossOpen(true);
  };
  // Where you jumped from with "Open full case", so a "Back to …" link can take you there.
  const [back, setBack] = useState<string | null>(null);

  // No case in the address = the start screen: pick who you are, then see your own open cases.
  const c = getCase(data, hashId) ?? null;
  const home = !c;

  // On a phone the case list slides over the page: Escape closes it, and the search box gets the focus.
  useEffect(() => {
    if (!listOpen) return;
    document.querySelector<HTMLInputElement>("#sidebar input[type=search]")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setListOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [listOpen]);

  const pick = (id: string) => {
    setBack(null);
    go(id);
    setListOpen(false);
    window.scrollTo(0, 0);
  };
  const openCase = (id: string) => {
    if (c) setBack(c.id);
    go(id);
    window.scrollTo(0, 0);
  };
  const backCase = back && back !== c?.id ? getCase(data, back) ?? null : null;
  const goHome = () => {
    setBack(null);
    setListOpen(false);
    go("");
    window.scrollTo(0, 0);
  };

  return (
    <>
      <header className="bar">
        <div className="bar-in">
          {!home && (
            <button className="menu" onClick={() => setListOpen(true)} aria-expanded={listOpen} aria-controls="sidebar">
              ☰ My cases
            </button>
          )}
          <button className="brand" onClick={goHome} aria-label="Memory Bank: go to the start screen">
            <span className="tri" aria-hidden="true">
              ▲
            </span>
            Memory Bank<span className="slash">/ Case desk</span>
          </button>
          {!home && <WhoAmI className="desk-only" />}
          <details className="data-menu desk-only" ref={menuRef}>
            <summary>Data and help</summary>
            <div className="data-pop">
              <DataTools onGlossary={() => openGlossary()} />
            </div>
          </details>
          {!home && (
            <button className="sec new-btn" onClick={() => setNewOpen(true)}>
              + <span className="new-long">New case</span>
              <span className="new-short">New</span>
            </button>
          )}
        </div>
      </header>

      {home ? (
        <main className="home">
          <h1>Memory Bank</h1>
          <p className="mut">The team’s past fixes, on the case you are working on.</p>
          <div className="home-who">
            <WhoAmI className="big" />
            <button className="sec" onClick={() => setNewOpen(true)}>
              + New case
            </button>
          </div>
          <CaseList current="" onPick={pick} />
          <div className="phone-tools">
            <DataTools onGlossary={() => openGlossary()} />
          </div>
        </main>
      ) : (
        <div className="layout">
          <aside id="sidebar" className={listOpen ? "open" : ""} aria-label="My cases and data">
            <div className="side-top phone-only">
              <b>My cases</b>
              <button onClick={() => setListOpen(false)}>Close</button>
            </div>
            <WhoAmI className="phone-only" />
            <CaseList current={c.id} onPick={pick} />
            <div className="phone-tools">
              <DataTools onGlossary={() => openGlossary()} />
            </div>
          </aside>
          {listOpen && <button className="scrim" aria-label="Close the case list" onClick={() => setListOpen(false)} />}
          <main>
            <CaseView key={c.id} c={c} onCases={goHome} back={backCase} onBack={() => backCase && pick(backCase.id)} onOpenCase={openCase} />
          </main>
        </div>
      )}

      <footer className="foot">All cases, people, firms and investors are made-up sample data. Demo: there is no sign-in, and changes are saved in this browser only.</footer>

      <NewCase
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(id) => {
          setNewOpen(false);
          pick(id);
        }}
      />
      <Glossary open={glossOpen} onClose={() => setGlossOpen(false)} />
    </>
  );
}
