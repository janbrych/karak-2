import { describe, expect, it } from "vitest";
import type { Action } from "@game/shared";
import { ignoreKey, keyCommand } from "./keys.ts";

const legal: Action[] = [{ type: "endTurn" }, { type: "rest" }];

describe("klávesové zkratky", () => {
  it("Mezerník a H ovládají kameru vždy", () => {
    expect(keyCommand(" ", [])).toEqual({ kind: "follow" });
    expect(keyCommand("H", [])).toEqual({ kind: "overview" });
  });

  it("E a R pošlou akci, jen když je povolená", () => {
    expect(keyCommand("e", legal)).toEqual({ kind: "action", action: { type: "endTurn" } });
    expect(keyCommand("R", legal)).toEqual({ kind: "action", action: { type: "rest" } });
    expect(keyCommand("e", [])).toBeNull();
    expect(keyCommand("x", legal)).toBeNull();
  });

  it("při psaní a se Ctrl/Cmd se zkratky ignorují", () => {
    const input = { tagName: "INPUT" } as unknown as EventTarget;
    expect(ignoreKey({ ctrlKey: false, metaKey: false, altKey: false, target: input })).toBe(true);
    expect(ignoreKey({ ctrlKey: false, metaKey: true, altKey: false, target: null })).toBe(true);
    expect(ignoreKey({ ctrlKey: false, metaKey: false, altKey: false, target: null })).toBe(false);
  });
});
