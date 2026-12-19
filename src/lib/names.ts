/**
 * Names. There is no sign-in in this demo: the visitor types their name on the welcome screen.
 * A name that matches someone on the team makes you that person. Any other name takes over the
 * sample case owner (Linh Pham in the sample data), so you land on a real case as its owner.
 */
import type { Data } from "./types";

/** The person in the sample data whose cases the visitor takes over. */
export const SAMPLE_OWNER = "Linh Pham";

/** Tidies a typed name. Returns "" if it is not a usable name: letters (any language), spaces, . ' and -, up to 40 characters. */
export function cleanName(raw: string): string {
  const n = raw.normalize("NFC").replace(/\s+/g, " ").trim();
  return /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{0,39}$/u.test(n) ? n : "";
}

/** The team member with this name, ignoring upper and lower case, if there is one. */
export function teamMember(d: Data, name: string): string | undefined {
  const n = name.toLowerCase();
  return Object.keys(d.staff).find((s) => s.toLowerCase() === n);
}

/** Puts a new name everywhere an old one appears (case owners, who wrote what, the team list). Exact matches only. */
export function renamePerson(d: Data, from: string, to: string): Data {
  if (!from || !to || from === to) return d;
  return JSON.parse(JSON.stringify(d).split(JSON.stringify(from)).join(JSON.stringify(to))) as Data;
}
