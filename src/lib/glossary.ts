/**
 * Plain-language meanings of the fund and compliance terms used in the app.
 * Shown as a small explanation when someone hovers, taps or tabs to a term, and as a list under "Words we use".
 */
export const GLOSSARY: Record<string, string> = {
  NIGO: "Not in good order: a form the fund admin sends back because something is missing or wrong.",
  KYC: "Know your customer: checking who an investor really is.",
  AML: "Anti-money laundering: checks that investor money is not from crime, including identity and owner documents.",
  UBO: "Ultimate beneficial owner: a person who in the end owns or controls an investor, often anyone with 25% or more.",
  PEP: "Politically exposed person: someone with a public role, who needs extra checks.",
  "W-8BEN-E": "US tax form a non-US company uses to state its tax status.",
  "W-8": "Family of US tax forms that non-US investors fill in.",
  "W-9": "US tax form that US investors fill in.",
  FATCA: "US law that makes non-US financial institutions report their US account holders.",
  GIIN: "Global Intermediary Identification Number: the ID a financial institution gets when it registers under FATCA.",
  CRS: "Common Reporting Standard: the international rules for sharing investors' account details between tax authorities.",
  MFN: "Most favoured nation: a clause that lets an investor get terms as good as those given to other investors.",
  LPA: "Limited partnership agreement: the fund's main legal contract.",
  RBE: "Luxembourg's register of beneficial owners.",
};

/** Terms that are not acronyms, explained only in the "Words we use" list. */
export const MORE_TERMS: Record<string, string> = {
  Vehicle: "A legal entity the fund uses to hold investors' money, such as the main fund, a parallel fund or a feeder fund. Each one needs its own documents.",
  "Parallel fund": "A second fund that invests side by side with the main fund on the same terms, often for investors with different tax needs.",
  "Feeder fund": "A fund that collects investors and invests their money into the main (master) fund.",
  Domicile: "The country where a vehicle is legally set up.",
  "First close": "The first date the fund accepts investor money.",
  "Fund admin": "An outside firm that keeps the fund's records and checks investors' documents.",
  "Law firm": "The firm that writes the fund's documents and reviews the forms built from them.",
  "Subscription agreement": "The document an investor signs to commit money to the fund.",
  "Investor questionnaire": "Questions that check an investor is allowed to invest.",
  "Side letter": "An extra agreement that gives one investor special terms.",
};

const KEYS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const RE = new RegExp(`(?<![\\w-])(${KEYS.map(escape).join("|")})(?![\\w-])`, "g");

/** Splits text into plain pieces and glossary terms, marking only the first time each term appears. */
export function splitTerms(text: string): { text: string; term?: string }[] {
  const out: { text: string; term?: string }[] = [];
  const seen = new Set<string>();
  let last = 0;
  for (const m of text.matchAll(RE)) {
    const t = m[1];
    if (seen.has(t)) continue;
    seen.add(t);
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: t, term: t });
    last = m.index! + t.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
