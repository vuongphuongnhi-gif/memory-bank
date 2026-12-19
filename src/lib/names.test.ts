import { describe, expect, it } from "vitest";
import seed from "../data/seed.json";
import type { Data } from "./types";
import { SAMPLE_OWNER, cleanName, renamePerson, teamMember } from "./names";

const data = () => ({ ...(structuredClone(seed) as unknown as Data), checks: {}, confirms: {} });

describe("names", () => {
  it("tidies a typed name and refuses anything that is not a name", () => {
    expect(cleanName("  Nhi   Vuong ")).toBe("Nhi Vuong");
    expect(cleanName("Vương Phương Nhi")).toBe("Vương Phương Nhi");
    expect(cleanName("Anne-Marie O’Neil")).toBe("Anne-Marie O’Neil");
    for (const bad of ["", "   ", "<script>alert(1)</script>", '"Linh Pham"', "R2D2", "a".repeat(41), "-Nhi"]) expect(cleanName(bad)).toBe("");
  });

  it("finds a team member whatever the case of the letters", () => {
    expect(teamMember(data(), "sara nguyen")).toBe("Sara Nguyen");
    expect(teamMember(data(), "Nhi Vuong")).toBeUndefined();
  });

  it("moves the sample owner's cases, problems and team place to the new name, and nothing else", () => {
    const before = data();
    const after = renamePerson(before, SAMPLE_OWNER, "Nhi Vuong");
    expect(JSON.stringify(after)).not.toContain(`"${SAMPLE_OWNER}"`);
    expect(after.cases.find((c) => c.id === "C-131")?.owner).toBe("Nhi Vuong");
    expect(after.staff["Nhi Vuong"]).toBe("Active");
    expect(after.cases.filter((c) => c.owner === "Nhi Vuong").length).toBe(before.cases.filter((c) => c.owner === SAMPLE_OWNER).length);
    expect(after.cases.filter((c) => c.owner === "Sara Nguyen").length).toBe(before.cases.filter((c) => c.owner === "Sara Nguyen").length);
    expect(renamePerson(after, "Nhi Vuong", SAMPLE_OWNER)).toEqual(before);
  });
});
