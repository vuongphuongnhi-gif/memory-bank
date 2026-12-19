import { fmtDate } from "../lib/stages";
import { isActive } from "../lib/memory";
import type { Case, Data } from "../lib/types";

const place = (x: string) => (/ Islands$|^Netherlands$|^United /.test(x) ? `the ${x}` : x);
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const lower = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
const an = (w: string) => (/^[aeiou]/i.test(w) ? "An" : "A");

/**
 * What the case is, in one short paragraph under its title. This is the only place the case facts are shown, so the
 * page does not repeat them; the stage, open problems and what is new each have their own place below.
 */
export function caseSummary(d: Data, c: Case): string {
  const closed = c.stage === 6;
  const type = lower(c.ftype || "fund");
  const kind = c.ftype ? `${an(type)} ${type} fund` : "A fund";
  const veh = c.veh > 1 ? `, with ${c.veh} vehicles` : "";
  const owner = `${c.owner}${isActive(d, c.owner) ? "" : " (who has since left)"}`;
  return [
    `${kind} set up in ${and(c.dom.map(place))}${veh}.`,
    closed
      ? `${c.law} were the lawyers, ${c.admin} was the fund admin, and ${owner} ran the case.`
      : `${c.law} are the lawyers, ${c.admin} is the fund admin, and ${owner} owns the case.`,
    closed
      ? `First close was on ${fmtDate(c.close)}, after ${c.days ?? "?"} working days, ${c.rounds ?? "?"} review rounds and ${c.nigo ?? "?"} forms sent back by the fund admin.`
      : `First close is planned for ${fmtDate(c.close)}.`,
  ].join(" ");
}
