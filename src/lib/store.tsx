/**
 * App state: the sample data plus everything people change, saved in the browser (localStorage).
 * Swapping this file for calls to a real API is the only change needed to share data across a team.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import seed from "../data/seed.json";
import type { Case, Data, Email, Note, Ticket } from "./types";

const KEY = "memory-bank:v1";

function seedData(): Data {
  const s = structuredClone(seed) as unknown as Omit<Data, "checks">;
  return { ...s, checks: {} };
}

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Data>;
      const base = seedData();
      const ok = ["cases", "tickets", "emails", "notes"].every((k) => Array.isArray((saved as Record<string, unknown>)[k]));
      if (!ok) return base;
      // lessons and staff always come from the latest seed; work people did is kept
      return { ...base, ...saved, lessons: base.lessons, staff: base.staff, checks: saved.checks ?? {} };
    }
  } catch {
    /* storage unavailable or corrupt: start from the sample data */
  }
  return seedData();
}

interface Store {
  data: Data;
  me: string;
  setMe: (n: string) => void;
  saveCase: (c: Case) => void;
  updateCase: (id: string, patch: Partial<Case>) => void;
  saveTicket: (t: Ticket) => void;
  updateTicket: (id: string, patch: Partial<Ticket>) => void;
  saveEmail: (e: Email) => void;
  updateEmail: (id: string, patch: Partial<Email>) => void;
  saveNote: (n: Note) => void;
  deleteNote: (id: string) => void;
  setCheck: (caseId: string, key: string, on: boolean) => void;
  reset: () => void;
  exportJson: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(load);
  const [me, setMeState] = useState<string>(() => {
    try {
      return localStorage.getItem(KEY + ":me") || "Linh Pham";
    } catch {
      return "Linh Pham";
    }
  });

  useEffect(() => {
    try {
      const { cases, tickets, emails, notes, checks } = data;
      localStorage.setItem(KEY, JSON.stringify({ cases, tickets, emails, notes, checks }));
    } catch {
      /* private mode or full storage: keep working in memory */
    }
  }, [data]);

  const setMe = useCallback((n: string) => {
    setMeState(n);
    try {
      localStorage.setItem(KEY + ":me", n);
    } catch {
      /* ignore */
    }
  }, []);

  const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);
  const patch = <T extends { id: string }>(list: T[], id: string, p: Partial<T>) => list.map((x) => (x.id === id ? { ...x, ...p } : x));

  const store = useMemo<Store>(
    () => ({
      data,
      me,
      setMe,
      saveCase: (c) => setData((d) => ({ ...d, cases: upsert(d.cases, c) })),
      updateCase: (id, p) => setData((d) => ({ ...d, cases: patch(d.cases, id, p) })),
      saveTicket: (t) => setData((d) => ({ ...d, tickets: upsert(d.tickets, t) })),
      updateTicket: (id, p) => setData((d) => ({ ...d, tickets: patch(d.tickets, id, p) })),
      saveEmail: (e) => setData((d) => ({ ...d, emails: upsert(d.emails, e) })),
      updateEmail: (id, p) => setData((d) => ({ ...d, emails: patch(d.emails, id, p) })),
      saveNote: (n) => setData((d) => ({ ...d, notes: upsert(d.notes, n) })),
      deleteNote: (id) => setData((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) })),
      setCheck: (caseId, key, on) => setData((d) => ({ ...d, checks: { ...d.checks, [caseId]: { ...(d.checks[caseId] ?? {}), [key]: on } } })),
      reset: () => setData(seedData()),
      exportJson: () => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "memory-bank-data.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
    }),
    [data, me, setMe],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
