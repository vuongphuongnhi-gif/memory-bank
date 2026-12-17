import { describe, expect, it } from "vitest";
import seed from "../data/seed.json";
import { mergeSaved } from "./store";
import type { Data } from "./types";

const base = (): Data => ({ ...(structuredClone(seed) as unknown as Omit<Data, "checks">), checks: {} });

describe("saved data", () => {
  it("keeps what people changed and adds sample items that are new since their last visit", () => {
    const b = base();
    const old = { cases: b.cases, tickets: b.tickets.slice(0, 100).map((t, i) => (i === 0 ? { ...t, title: "Edited by me" } : t)), emails: b.emails, notes: [] };
    const m = mergeSaved(b, old);
    expect(m.tickets.length).toBe(b.tickets.length);
    expect(m.tickets.find((t) => t.id === b.tickets[0].id)!.title).toBe("Edited by me");
  });
});
