import { describe, expect, it } from "vitest";
import { CODE_ALPHABET, cleanName, isRoomCode, makeRoomCode, normalizeRoomCode, startProblem, uniqueName } from "./index.ts";

describe("kód místnosti", () => {
  it("má 4 znaky z abecedy bez záměnných znaků", () => {
    for (let i = 0; i < 200; i++) expect(isRoomCode(makeRoomCode())).toBe(true);
    for (const c of "0O1IL") expect(CODE_ALPHABET).not.toContain(c);
  });

  it("vstup od hráče se upraví: malá písmena, mezery, pomlčky", () => {
    expect(normalizeRoomCode(" k7-qx ")).toBe("K7QX");
    expect(normalizeRoomCode("abcdef")).toBe("ABCD");
    expect(isRoomCode("K7QX")).toBe(true);
    expect(isRoomCode("K7Q")).toBe(false);
    expect(isRoomCode("K0QX")).toBe(false);
  });
});

describe("přezdívka", () => {
  it("ořízne mezery, řídicí znaky a délku; neplatná → prázdná", () => {
    expect(cleanName("  Jan   Novák ")).toBe("Jan Novák");
    expect(cleanName("a\u0000b\u0007c")).toBe("abc");
    expect(cleanName("x".repeat(50))).toHaveLength(20);
    expect(cleanName("   ")).toBe("");
    expect(cleanName(42)).toBe("");
  });

  it("obsazená přezdívka dostane číslo (bez ohledu na velikost písmen)", () => {
    expect(uniqueName("Jan", [])).toBe("Jan");
    expect(uniqueName("Jan", ["jan"])).toBe("Jan 2");
    expect(uniqueName("Jan", ["Jan", "Jan 2"])).toBe("Jan 3");
    expect(uniqueName("x".repeat(20), ["x".repeat(20)])).toBe("x".repeat(18) + " 2");
  });
});

describe("start hry z lobby", () => {
  it("chce 2–5 hráčů, každý s jiným hrdinou", () => {
    expect(startProblem([{ hero: "borek" }])).toMatch(/aspoň 2/);
    expect(startProblem([{ hero: "borek" }, { hero: "" }])).toMatch(/Jeden hráč/);
    expect(startProblem([{ hero: "" }, { hero: "" }, { hero: "zar" }])).toMatch(/2 hráči/);
    expect(startProblem([{ hero: "borek" }, { hero: "borek" }])).toMatch(/jen jednou/);
    expect(startProblem([{ hero: "borek" }, { hero: "nikdo" }])).toMatch(/nemá hrdinu/);
    expect(startProblem([{ hero: "borek" }, { hero: "mirra" }])).toBeNull();
  });
});
