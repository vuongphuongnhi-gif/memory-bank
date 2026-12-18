import type { Case } from "./types";

export const STAGES = ["", "Scoping", "Build documents", "Counsel review", "Investor submissions", "Fund admin export", "Closed"];
export const STAGE_HINTS = [
  "",
  "Agree vehicles, timeline and quote",
  "Build the forms from the law firm template",
  "The law firm reviews the forms",
  "Investors fill in; NIGO and AML checks",
  "Send the investor file to the fund admin",
  "First close done",
];

/** Ticket types and the stage each one belongs to. */
export const TYPE_STAGE: Record<string, number> = {
  Scoping: 1,
  "Form build": 2,
  "Counsel review": 3,
  "Side letter": 3,
  "Investor error (NIGO)": 4,
  "KYC / AML": 4,
  "Export to fund admin": 5,
};
export const TYPES_BY_STAGE: Record<number, string[]> = {
  1: ["Scoping"],
  2: ["Form build"],
  3: ["Counsel review", "Side letter"],
  4: ["Investor error (NIGO)", "KYC / AML"],
  5: ["Export to fund admin"],
};
export const OUTCOMES = ["Worked", "Partly worked", "Fixed after comment", "Fixed after returns", "Fixed after rejection", "Lesson only"];

export const shortAdmin = (a: string) => a.replace(/ (Fund )?(Services|Admin|Administration)$/, "");

export interface Part {
  key: string;
  label: string;
  value: (c: Case, extra: PartContext) => string;
}
export interface PartContext {
  pastFunds: string[];
  similarDays: number[];
}

/**
 * The structure of every case: for each stage, the parts a case owner checks.
 * For stages 2-5 the key is the document name, which is how tickets and lessons are filed.
 */
export const PARTS: Record<number, Part[]> = {
  1: [
    { key: "veh", label: "Vehicles and structure", value: (c) => `${c.veh} vehicle${c.veh > 1 ? "s" : ""}, ${c.struct}` },
    { key: "dom", label: "Domicile", value: (c) => c.dom.join(", ") },
    { key: "client", label: "Client history", value: (_c, x) => (x.pastFunds.length ? `${x.pastFunds.length} past fund${x.pastFunds.length > 1 ? "s" : ""}: ${x.pastFunds.join(", ")}` : "New client") },
    { key: "law", label: "Law firm and template", value: (c) => `${c.law}${c.tpl ? ", " + c.tpl : ""}` },
    { key: "side", label: "Large investors and side letters", value: (c) => (c.inv ? `About ${c.inv} investors` : "Investor count not set") },
    {
      key: "time",
      label: "Timeline and quote",
      value: (c, x) =>
        `First close ${fmtDate(c.close)}` +
        (x.similarDays.length ? ` · similar cases took ${Math.min(...x.similarDays)} to ${Math.max(...x.similarDays)} working days` : ""),
    },
  ],
  2: [
    { key: "Subscription agreement", label: "Subscription agreement", value: (c) => `${c.law} template${c.tpl ? " " + c.tpl : ""}` },
    { key: "Investor questionnaire", label: "Investor questionnaire", value: (c) => (c.inv ? `About ${c.inv} investors` : "") },
    { key: "Tax forms", label: "Tax forms", value: () => "W-8 and W-9 forms" },
    { key: "AML checklist", label: "AML checklist", value: (c) => `${shortAdmin(c.admin)}'s checklist` },
    { key: "Side letter", label: "Side letters", value: () => "Large investors only" },
  ],
  3: [
    { key: "Subscription agreement", label: "Subscription agreement", value: (c) => `Reviewed by ${c.law}` },
    { key: "Investor questionnaire", label: "Investor questionnaire", value: (c) => `Reviewed by ${c.law}` },
    { key: "Side letter", label: "Side letters", value: (c) => `Reviewed by ${c.law}` },
  ],
  4: [
    { key: "Tax forms", label: "Tax forms", value: (c) => `Reviewed by ${shortAdmin(c.admin)}` },
    { key: "AML checklist", label: "AML and owner documents", value: (c) => `Reviewed by ${shortAdmin(c.admin)}` },
    { key: "Investor questionnaire", label: "Investor questionnaire", value: () => "Eligibility answers" },
    { key: "Subscription agreement", label: "Signatures", value: () => "Every holder signs" },
  ],
  5: [{ key: "Export file", label: "Investor file for the fund admin", value: (c) => `Sent to ${c.admin}` }],
};

/** Scoping lessons say which part of the case they apply to. */
export const SCOPING_LESSON_PART: Record<string, string> = { veh: "veh", newdom: "dom", repeat: "client", samefirm: "law", all: "side" };

const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** One date format everywhere: "16 Dec 2026". Month-only values ("Dec 2026") are shown as they are. */
export function fmtDate(s?: string | null): string {
  if (!s) return "";
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
  const d = parse(s.slice(0, 10));
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Dec 2026" -> "2026-12-01", so month-only dates can be compared; ISO dates pass through. */
export function toIso(s: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^([A-Za-z]{3})\w*\s+(\d{4})$/);
  const i = m ? MONTHS.indexOf(m[1][0].toUpperCase() + m[1].slice(1, 3).toLowerCase()) : -1;
  return i >= 0 ? `${m![2]}-${String(i + 1).padStart(2, "0")}-01` : "";
}
export function today(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}
export function daysBetween(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
}
export const firstName = (n: string) => n.split(" ")[0];

export const FUND_TYPES = ["Private equity", "Venture capital", "Private credit", "Real estate", "Infrastructure"];
export const FUND_NUMBERS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/** "Real Estate Fund III" -> { series: "Real Estate Fund", number: "III" }; "Europe Fund" -> { series: "Europe Fund", number: "" }. */
export function splitFundName(name: string): { series: string; number: string } {
  const m = name.trim().match(/^(.*?)\s+([IVX]+)$/);
  return m && FUND_NUMBERS.includes(m[2]) ? { series: m[1], number: m[2] } : { series: name.trim(), number: "" };
}

export const fundName = (series: string, number: string) => [series.trim() || "Fund", number].filter(Boolean).join(" ");
