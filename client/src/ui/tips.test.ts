import { describe, expect, it } from "vitest";
import { legalActions, publicView } from "@game/shared";
import { playing } from "../../../shared/src/test/fixtures.ts";
import { tipFor } from "./tips.ts";

describe("tipy podle situace", () => {
  it("na začátku tahu radí průzkum, cizí tah bez tipu", () => {
    const s = playing(["borek", "mirra"]);
    expect(tipFor(publicView(s), "p1", legalActions(s, "p1"))).toMatch(/[Pp]růzkum/);
    expect(tipFor(publicView(s), "p2", [])).toBeNull();
  });
  it("bitva má vlastní tip", () => {
    const s = playing(["borek", "mirra"]);
    s.turn!.pending = { kind: "combat", target: "0,-1", boss: false, stage: "before", use: [], dice: [], jiskry: 0, rerolled: false };
    expect(tipFor(publicView(s), "p1", legalActions(s, "p1"))).toMatch(/Bitva/);
  });
});
