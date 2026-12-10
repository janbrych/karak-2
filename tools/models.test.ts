/** Kontrola vyexportovaných modelů (krok 4.2+): platné .glb, rozumná velikost, náhled existuje. */
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HEROES } from "../shared/src/index.ts";
import { ITEM_NODE, MONSTER_MODEL } from "../client/src/scene/modelMap.ts";

const FIGURES = [...Object.keys(HEROES), ...new Set(Object.values(MONSTER_MODEL))];

const DIR = new URL("../client/public/models/", import.meta.url);
const PREVIEWS = new URL("../docs/img/models/", import.meta.url);

type Gltf = {
  asset: { version: string };
  nodes?: { name?: string }[];
  meshes?: unknown[];
  materials?: { name?: string }[];
  animations?: { name?: string }[];
  skins?: unknown[];
};

/** Přečte JSON část souboru .glb (hlavička 12 B + první chunk). */
export function readGlb(path: URL): Gltf {
  const buf = readFileSync(path);
  expect(buf.toString("ascii", 0, 4)).toBe("glTF");
  expect(buf.readUInt32LE(4)).toBe(2);
  expect(buf.readUInt32LE(8)).toBe(buf.length);
  const jsonLen = buf.readUInt32LE(12);
  expect(buf.toString("ascii", 16, 20)).toBe("JSON");
  return JSON.parse(buf.toString("utf8", 20, 20 + jsonLen)) as Gltf;
}

const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith(".glb")) : [];

describe("modely z Blenderu", () => {
  it("existuje aspoň jeden model", () => expect(files.length).toBeGreaterThan(0));

  for (const f of files) {
    it(`${f}: platné glTF 2.0 s meshem, malé, s náhledem`, () => {
      const g = readGlb(new URL(f, DIR));
      expect(g.asset.version).toBe("2.0");
      expect(g.meshes?.length ?? 0).toBeGreaterThan(0);
      expect(statSync(new URL(f, DIR)).size).toBeLessThan(400 * 1024); // low-poly → malé soubory
      expect(existsSync(new URL(f.replace(".glb", ".png"), PREVIEWS))).toBe(true);
    });
  }
});

describe("každá věc ze hry má model", () => {
  const has = (id: string) => files.includes(`${id}.glb`);
  it("všech 6 hrdinů, všechny příšery a královna", () => {
    for (const id of FIGURES) expect(has(id), id).toBe(true);
  });
  it("rekvizity: truhla, klíč, kostka, oblouk průchodu, oltář svatyně", () => {
    for (const id of ["truhla", "klic", "kostka", "oblouk", "oltar"]) expect(has(id), id).toBe(true);
  });
  it("items.glb má uzel item_<id> pro každý předmět", () => {
    const names = new Set(readGlb(new URL("items.glb", DIR)).nodes?.map((n) => n.name));
    for (const [id, node] of Object.entries(ITEM_NODE)) expect(names.has(`item_${node}`), id).toBe(true);
  });
  it("truhla a mimik mají víko jako samostatnou část (pro animaci otevření)", () => {
    for (const f of ["truhla.glb", "mimik.glb"]) {
      expect(readGlb(new URL(f, DIR)).nodes?.some((n) => n.name === "lid"), f).toBe(true);
    }
  });
});

describe("animace (krok 4.7)", () => {
  const clips = (f: string) => new Set(readGlb(new URL(f, DIR)).animations?.map((a) => a.name));
  it("každá figurka má idle, walk, attack, hit, death", () => {
    for (const id of FIGURES) {
      const c = clips(`${id}.glb`);
      for (const clip of ["idle", "walk", "attack", "hit", "death"]) expect(c.has(clip), `${id}: ${clip}`).toBe(true);
    }
  });
  it("truhla se umí otevřít", () => expect(clips("truhla.glb").has("open")).toBe(true));
});
