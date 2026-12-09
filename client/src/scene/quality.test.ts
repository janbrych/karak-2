import { describe, expect, it } from "vitest";
import { detectQuality } from "./quality.ts";

describe("kvalita grafiky podle zařízení", () => {
  const pc = { param: null, coarsePointer: false, cores: 8, width: 1920 };
  it("počítač = vysoká, telefon = nízká", () => {
    expect(detectQuality(pc)).toBe("high");
    expect(detectQuality({ ...pc, coarsePointer: true, width: 844, cores: 6 })).toBe("low");
  });
  it("silný tablet zůstane na vysoké, slabý spadne na nízkou", () => {
    expect(detectQuality({ ...pc, coarsePointer: true, width: 1366, cores: 8, memory: 8 })).toBe("high");
    expect(detectQuality({ ...pc, coarsePointer: true, width: 1366, cores: 4 })).toBe("low");
  });
  it("?efekty=0 / ?efekty=1 přebije detekci", () => {
    expect(detectQuality({ ...pc, param: "0" })).toBe("low");
    expect(detectQuality({ ...pc, coarsePointer: true, width: 700, cores: 2, param: "1" })).toBe("high");
    expect(detectQuality({ ...pc, param: "2" })).toBe("ultra"); // desktopová appka
  });
});
