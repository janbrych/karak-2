import { describe, expect, it } from "vitest";
import { MAX_PLAYERS, MIN_PLAYERS, ROOM_NAME } from "./index.ts";

describe("shared", () => {
  it("má rozumné limity hráčů", () => {
    expect(MIN_PLAYERS).toBe(2);
    expect(MAX_PLAYERS).toBe(5);
    expect(ROOM_NAME).toBeTruthy();
  });
});
