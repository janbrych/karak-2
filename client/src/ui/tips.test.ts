import { describe, expect, it } from "vitest";
import { legalActions, publicView } from "@game/shared";
import { playing } from "../../../shared/src/test/fixtures.ts";
import { tipFor } from "./tips.ts";

describe("tipy podle situace", () => {
  it("na začátku tahu radí průzkum, cizí tah bez tipu", () => {
    const s = playing(["borek", "mirra"]);
    expect(tipFor(publicView(s), "p1", legalActions(s, "p1"))).toMatch(/průzkum/);
    expect(tipFor(publicView(s), "p2", [])).toBeNull();
  });
  it("plný Sporoměr varuje i hráče, který není na tahu", () => {
    const s = playing(["borek", "mirra"]);
    s.spore = 10;
    expect(tipFor(publicView(s), "p2", [])).toMatch(/Sporoměr/);
  });
  it("souboj a otáčení dlaždice mají vlastní tip", () => {
    const s = playing(["borek", "mirra"]);
    s.turn!.pending = { kind: "combat", target: "0,-1", ranged: false, stage: "before", dice: null, jiskra: false };
    expect(tipFor(publicView(s), "p1", legalActions(s, "p1"))).toMatch(/Souboj/);
  });
});
