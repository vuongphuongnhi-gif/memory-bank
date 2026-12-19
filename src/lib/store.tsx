/**
 * App state: the sample data plus everything people change, saved in the browser (localStorage).
 * Swapping this file for calls to a real API is the only change needed to share data across a team.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import seed from "../data/seed.json";
import type { Case, Data, Email, Note, Ticket } from "./types";
import { SAMPLE_OWNER, cleanName, renamePerson, teamMember } from "./names";

const KEY = "memory-bank:v1";

function seedData(): Data {
  const s = structuredClone(seed) as unknown as Omit<Data, "checks">;
  return { ...s, checks: {}, confirms: {} };
}

/** The sample data, with the sample case owner under the name the visitor gave. */
const sample = (you: string) => renamePerson(seedData(), SAMPLE_OWNER, you);

const read = (k: string) => {
  try {
    return localStorage.getItem(k) ?? "";
  } catch {
    return "";
  }
};
const write = (k: string, v: string) => {
  try {
    if (v) localStorage.setItem(k, v);
    else localStorage.removeItem(k);
  } catch {
    /* private mode: keep working in memory */
  }
};

/** What people saved wins; anything added to the sample data since they last visited is added alongside it. */
export function mergeSaved(base: Data, saved: Pick<Data, "cases" | "tickets" | "emails" | "notes"> & { checks?: Data["checks"]; confirms?: Data["confirms"] }): Data {
  const byId = <T extends { id: string }>(seedList: T[], savedList: T[]) => {
    const ids = new Set(savedList.map((x) => x.id));
    return [...seedList.filter((x) => !ids.has(x.id)), ...savedList];
  };
  return {
    ...base,
    cases: byId(base.cases, saved.cases),
    tickets: byId(base.tickets, saved.tickets),
    emails: byId(base.emails, saved.emails),
    notes: byId(base.notes, saved.notes),
    checks: saved.checks ?? {},
    confirms: saved.confirms ?? {},
  };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const str = (x: unknown) => typeof x === "string";

/**
 * Checks a data file someone loads (for example one a teammate downloaded) before it replaces what is in this browser.
 * Returns the merged data, or a plain sentence saying what is wrong with the file.
 */
export function parseImport(raw: string, you = SAMPLE_OWNER): { data: Data } | { error: string } {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return { error: "This file is not valid JSON. Use a file made with \u201cDownload data\u201d." };
  }
  if (!isObj(obj)) return { error: "This file does not look like Memory Bank data." };
  for (const k of ["cases", "tickets", "emails", "notes"]) if (!Array.isArray(obj[k])) return { error: `The file has no list of ${k}. Use a file made with \u201cDownload data\u201d.` };
  const cases = obj.cases as unknown[];
  const okCase = (c: unknown) => isObj(c) && str(c.id) && str(c.client) && str(c.fund) && str(c.law) && str(c.admin) && Array.isArray(c.dom) && typeof c.stage === "number" && c.stage >= 1 && c.stage <= 6;
  const okTicket = (t: unknown) => isObj(t) && str(t.id) && str(t.case) && str(t.title) && str(t.type) && (t.status === "Open" || t.status === "Resolved");
  const okEmail = (e: unknown) => isObj(e) && str(e.id) && str(e.case) && str(e.subj);
  const okNote = (n: unknown) => isObj(n) && str(n.id) && str(n.case) && str(n.text) && typeof n.stage === "number";
  const bad = [
    ["case", cases.findIndex((c) => !okCase(c))],
    ["ticket", (obj.tickets as unknown[]).findIndex((t) => !okTicket(t))],
    ["email", (obj.emails as unknown[]).findIndex((e) => !okEmail(e))],
    ["note", (obj.notes as unknown[]).findIndex((n) => !okNote(n))],
  ].find(([, i]) => (i as number) >= 0);
  if (bad) return { error: `${String(bad[0])[0].toUpperCase() + String(bad[0]).slice(1)} number ${(bad[1] as number) + 1} in the file is missing information, so nothing was loaded.` };
  const checks = isObj(obj.checks) ? (obj.checks as Data["checks"]) : {};
  const confirms = isObj(obj.confirms) ? (obj.confirms as Data["confirms"]) : {};
  return { data: mergeSaved(sample(you), { cases: obj.cases as Case[], tickets: obj.tickets as Ticket[], emails: obj.emails as Email[], notes: obj.notes as Note[], checks, confirms }) };
}

function load(you: string): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Data>;
      const base = sample(you);
      const ok = ["cases", "tickets", "emails", "notes"].every((k) => Array.isArray((saved as Record<string, unknown>)[k]));
      if (!ok) return base;
      // Lessons and staff always come from the latest sample data. For everything else, what people saved wins,
      // and anything new in the sample data (added after they first visited) is added alongside it.
      return mergeSaved(base, saved as Pick<Data, "cases" | "tickets" | "emails" | "notes"> & { checks?: Data["checks"]; confirms?: Data["confirms"] });
    }
  } catch {
    /* storage unavailable or corrupt: start from the sample data */
  }
  return sample(you);
}

interface Store {
  data: Data;
  /** Who is using the app; "" until they type their name on the welcome screen. */
  me: string;
  /** The name the sample case owner goes by now (the last new name typed). */
  you: string;
  /** Takes a typed name. Returns the name used and whose cases it now owns in the data before the change, or an error. */
  enter: (raw: string) => { name: string; was: string } | { error: string };
  /** Forgets the name, so the welcome screen asks again. */
  leave: () => void;
  saveCase: (c: Case) => void;
  updateCase: (id: string, patch: Partial<Case>) => void;
  saveTicket: (t: Ticket) => void;
  updateTicket: (id: string, patch: Partial<Ticket>) => void;
  saveEmail: (e: Email) => void;
  updateEmail: (id: string, patch: Partial<Email>) => void;
  saveNote: (n: Note) => void;
  deleteNote: (id: string) => void;
  setCheck: (caseId: string, key: string, on: boolean) => void;
  confirm: (stickyId: string) => void;
  reset: () => void;
  exportJson: () => void;
  importData: (d: Data) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  // you = the name the sample case owner goes by now; me = who is using the app ("" = not said yet).
  const [you, setYouState] = useState<string>(() => read(KEY + ":you") || SAMPLE_OWNER);
  const [data, setData] = useState<Data>(() => load(you));
  const [me, setMeState] = useState<string>(() => read(KEY + ":name"));

  useEffect(() => {
    try {
      const { cases, tickets, emails, notes, checks, confirms } = data;
      localStorage.setItem(KEY, JSON.stringify({ cases, tickets, emails, notes, checks, confirms }));
    } catch {
      /* private mode or full storage: keep working in memory */
    }
  }, [data]);

  const setMe = useCallback((n: string) => {
    setMeState(n);
    write(KEY + ":name", n);
  }, []);
  const setYou = useCallback((n: string) => {
    setYouState(n);
    write(KEY + ":you", n === SAMPLE_OWNER ? "" : n);
  }, []);

  const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);
  const patch = <T extends { id: string }>(list: T[], id: string, p: Partial<T>) => list.map((x) => (x.id === id ? { ...x, ...p } : x));

  const store = useMemo<Store>(
    () => ({
      data,
      me,
      you,
      enter: (raw) => {
        const name = cleanName(raw);
        if (!name) return { error: "Type your name using letters, for example Nhi Vuong." };
        // Someone on the team: you become them.
        const member = teamMember(data, name);
        if (member) {
          setMe(member);
          return { name: member, was: member };
        }
        // Anyone else takes over the sample case owner's cases, unless the name is already used for something else.
        if (JSON.stringify(data).includes(JSON.stringify(name))) return { error: "That name is already used in the sample data. Try your full name." };
        setData((d) => renamePerson(d, you, name));
        setYou(name);
        setMe(name);
        return { name, was: you };
      },
      leave: () => setMe(""),
      saveCase: (c) => setData((d) => ({ ...d, cases: upsert(d.cases, c) })),
      updateCase: (id, p) => setData((d) => ({ ...d, cases: patch(d.cases, id, p) })),
      saveTicket: (t) => setData((d) => ({ ...d, tickets: upsert(d.tickets, t) })),
      updateTicket: (id, p) => setData((d) => ({ ...d, tickets: patch(d.tickets, id, p) })),
      saveEmail: (e) => setData((d) => ({ ...d, emails: upsert(d.emails, e) })),
      updateEmail: (id, p) => setData((d) => ({ ...d, emails: patch(d.emails, id, p) })),
      saveNote: (n) => setData((d) => ({ ...d, notes: upsert(d.notes, n) })),
      deleteNote: (id) => setData((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) })),
      confirm: (id) => setData((d) => ({ ...d, confirms: { ...d.confirms, [id]: { by: me, at: new Date().toISOString().slice(0, 10) } } })),
      setCheck: (caseId, key, on) => setData((d) => ({ ...d, checks: { ...d.checks, [caseId]: { ...(d.checks[caseId] ?? {}), [key]: on } } })),
      // A full reset: the sample data as it first was, and the welcome screen asks for a name again.
      reset: () => {
        setData(seedData());
        setYou(SAMPLE_OWNER);
        setMe("");
      },
      importData: (next) => setData(next),
      exportJson: () => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "memory-bank-data.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
    }),
    [data, me, you, setMe, setYou],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
