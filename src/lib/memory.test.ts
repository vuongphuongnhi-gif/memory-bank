import { describe, expect, it } from "vitest";
import seed from "../data/seed.json";
import type { Case, Data } from "./types";
import { fundName, splitFundName } from "./stages";
import {
  baseRate,
  clientDefaults,
  firstTimeAdvice,
  getCase,
  hasCloseMatches,
  hotspots,
  lessonsFor,
  nextFundNumber,
  nextId,
  noMemoryFlags,
  partOf,
  problemsAt,
  routeCase,
  routeTicket,
  similarCases,
  similarForStage,
  similarity,
  similarTickets,
  stickiesFor,
  whatsNew,
} from "./memory";

const data = (): Data => ({ ...(structuredClone(seed) as unknown as Omit<Data, "checks">), checks: {} });

describe("sample data", () => {
  it("has the cases, tickets, emails and lessons the app expects", () => {
    const d = data();
    expect(d.cases.length).toBe(32);
    expect(d.tickets.length).toBeGreaterThan(100);
    expect(d.emails.length).toBeGreaterThan(200);
    expect(d.lessons.length).toBe(32);
    for (const t of d.tickets) expect(getCase(d, t.case), t.id).toBeDefined();
  });
});

describe("similar cases", () => {
  it("only returns closed cases and never the case itself", () => {
    const d = data();
    const c = getCase(d, "C-131")!;
    const sim = similarCases(d, c);
    expect(sim.length).toBeGreaterThan(0);
    expect(sim.every((x) => x.stage === 6 && x.id !== c.id)).toBe(true);
  });

  it("at counsel review only keeps cases with the same law firm", () => {
    const d = data();
    const c = getCase(d, "C-131")!;
    const s3 = similarForStage(similarCases(d, c), c, 3);
    expect(s3.every((x) => x.law === c.law)).toBe(true);
  });
});

describe("pain points", () => {
  it("counts each similar case at most once per part", () => {
    const d = data();
    const c = getCase(d, "C-131")!;
    const sim = similarCases(d, c);
    const hits = problemsAt(d, sim, 4, "AML checklist");
    expect(new Set(hits.map((h) => h.case.id)).size).toBe(hits.length);
    expect(hits.length).toBeLessThanOrEqual(sim.length);
  });

  it("does not count fixes that were done up front as problems", () => {
    const d = data();
    const prefill = d.tickets.find((t) => /^Pre-filled/.test(t.title))!;
    const c = getCase(d, prefill.case)!;
    const hits = problemsAt(d, [c], 2, partOf(prefill));
    expect(hits.flatMap((h) => h.tickets).some((t) => t.id === prefill.id)).toBe(false);
  });

  it("gives a most-common part for stages with history", () => {
    const d = data();
    const h = hotspots(d, getCase(d, "C-131")!);
    expect(h).toHaveLength(5);
    expect(h.some((x) => x.label)).toBe(true);
  });
});

describe("lessons and sticky notes", () => {
  it("only shows a law firm's lessons on that firm's cases", () => {
    const d = data();
    const cole = d.cases.find((c) => c.law === "Cole Partners")!;
    expect(lessonsFor(d, cole).some((l) => l.law === "Baxter & Lane")).toBe(false);
  });

  it("never shows replaced lessons", () => {
    const d = data();
    for (const c of d.cases) expect(lessonsFor(d, c).some((l) => l.status === "Replaced")).toBe(false);
  });

  it("shares a fix saved as a lesson with other cases of the same law firm", () => {
    const d = data();
    const [a, b] = d.cases.filter((c) => c.law === "Baxter & Lane");
    expect(a && b).toBeTruthy();
    d.tickets.push({ id: "T-9999", case: a.id, opened: "2026-12-01", by: "Linh Pham", type: "Counsel review", doc: "Side letter", part: "Side letter", title: "Test fix", what: "", fix: "Did the thing", outcome: "Worked", status: "Resolved", lesson: true, closed: "2026-12-02" });
    expect(stickiesFor(d, b, 3, "Side letter").some((s) => s.id === "T-9999")).toBe(true);
    const other = d.cases.find((c) => c.law !== "Baxter & Lane")!;
    expect(stickiesFor(d, other, 3, "Side letter").some((s) => s.id === "T-9999")).toBe(false);
  });

  it("keeps a private note on its own case only", () => {
    const d = data();
    const [a, b] = d.cases.filter((c) => c.law === "Baxter & Lane");
    d.notes.push({ id: "N-9", case: a.id, stage: 2, part: "Tax forms", text: "private", by: "Linh Pham", at: "2026-12-01", share: false });
    expect(stickiesFor(d, a, 2, "Tax forms").some((s) => s.id === "N-9")).toBe(true);
    expect(stickiesFor(d, b, 2, "Tax forms").some((s) => s.id === "N-9")).toBe(false);
  });
});

describe("what is new", () => {
  const fresh = (over: Partial<Case>): Case => ({ id: "X", client: "New client", fund: "Fund I", ftype: "", law: "Baxter & Lane", tpl: "", admin: "Northstar Fund Services", dom: ["Cayman Islands"], struct: "Standalone", veh: 1, inv: 10, owner: "Linh Pham", opened: "2026-12-20", close: "2027-03-01", stage: 1, ...over });

  it("flags a law firm nobody has worked with", () => {
    const d = data();
    const c = fresh({ law: "Brand New LLP" });
    expect(whatsNew(d, c)).toContain("First case with Brand New LLP");
    expect(noMemoryFlags(d, c, 1, "law").length).toBe(1);
  });

  it("says nothing new for a familiar mix", () => {
    const d = data();
    expect(whatsNew(d, fresh({}))).toEqual([]);
  });
});

describe("routing", () => {
  it("sends a ticket to the case owner when they are still on the team", () => {
    const d = data();
    const c = getCase(d, "C-131")!;
    expect(routeTicket(d, c, 3).to).toBe(c.owner);
  });

  it("sends a ticket to someone still on the team when the owner has left", () => {
    const d = data();
    const c = { ...getCase(d, "C-131")!, owner: "Minh Tran" };
    const r = routeTicket(d, c, 3);
    expect(d.staff[r.to]).toBe("Active");
    expect(r.why).toMatch(/has left/);
  });

  it("only gives new cases to people still on the team", () => {
    const d = data();
    expect(d.staff[routeCase(d, { law: "Baxter & Lane", admin: "Atlas Fund Admin" }).to]).toBe("Active");
  });
});

describe("helpers", () => {
  it("finds similar past tickets by words", () => {
    const d = data();
    const c = getCase(d, "C-131")!;
    const r = similarTickets(d, c, 3, "signature pages moved to the end");
    expect(r.length).toBeGreaterThan(0);
  });

  it("makes the next id in a series", () => {
    expect(nextId(["T-1001", "T-1128", "T-900"], "T-")).toBe("T-1129");
    expect(nextId([], "N-")).toBe("N-1");
  });
});

describe("fund type and fund names", () => {
  it("counts the same fund type towards similarity", () => {
    const d = data();
    const c = getCase(d, "C-131")!;
    expect(similarity(c, { ...c, id: "Y" })).toBe(similarity(c, { ...c, id: "Y", ftype: "Real estate" }) + 1);
  });

  it("flags a fund type the client has not done before", () => {
    const d = data();
    const c = { ...getCase(d, "C-131")!, id: "X", opened: "2026-12-20", ftype: "Private credit" };
    expect(whatsNew(d, c)).toContain("First private credit fund for Harborview Capital");
  });

  it("splits and builds fund names", () => {
    expect(splitFundName("Real Estate Fund III")).toEqual({ series: "Real Estate Fund", number: "III" });
    expect(splitFundName("Europe Fund")).toEqual({ series: "Europe Fund", number: "" });
    expect(fundName("Credit", "III")).toBe("Credit III");
    expect(fundName("", "")).toBe("Fund");
  });

  it("suggests the next fund number for a returning client", () => {
    const d = data();
    expect(nextFundNumber(d, "Harborview Capital", "Fund")).toBe("IV");
    expect(nextFundNumber(d, "Juniper Ridge", "Real Estate Fund")).toBe("IV");
    expect(nextFundNumber(d, "Saltmarsh Capital", "Credit")).toBe("III");
    expect(nextFundNumber(d, "Brand New Client", "Fund")).toBe("I");
    expect(clientDefaults(d, "Saltmarsh Capital")).toEqual({ series: "Credit", ftype: "Private credit" });
  });
});

describe("a completely new case", () => {
  const brandNew = (): Case => ({ id: "X", client: "Ashgrove Partners", fund: "Fund I", ftype: "Private credit", law: "Whitfield & Crane", tpl: "", admin: "Kingsway Fund Services", dom: ["Ireland"], struct: "Standalone", veh: 1, inv: 40, owner: "Linh Pham", opened: "2026-12-20", close: "2027-04-30", stage: 1 });

  it("knows there are no close matches", () => {
    expect(hasCloseMatches(data(), brandNew())).toBe(false);
    const d = data();
    expect(hasCloseMatches(d, getCase(d, "C-131")!)).toBe(true);
  });

  it("gives first-time advice for a new law firm, fund admin and domicile", () => {
    const d = data(), c = brandNew();
    expect(firstTimeAdvice(d, c, 1, "law")[0].title).toMatch(/Whitfield & Crane/);
    expect(firstTimeAdvice(d, c, 5, "Export file")[0].title).toMatch(/sample import file/);
    expect(firstTimeAdvice(d, c, 1, "dom")[0].title).toMatch(/Ireland/);
    expect(firstTimeAdvice(d, getCase(d, "C-131")!, 1, "law")).toEqual([]);
  });

  it("falls back to what usually goes wrong across all past cases", () => {
    const r = baseRate(data(), 4, "AML checklist");
    expect(r.hits).toBeGreaterThan(0);
    expect(r.top.length).toBeGreaterThan(0);
  });
});
