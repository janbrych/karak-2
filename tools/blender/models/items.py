"""
Předměty na zemi – malá ikona na hexagonovém podstavci, záře podle typu (zbraň bílá, kouzlo modrá, relikvie zlatá).
Jeden soubor items.glb: každý předmět je uzel `item_<id>` (klient si vybere podle id z shared/content/items.ts).
"""
import math

from lib import PALETTE, assembly, box, empty, gem, hexa, material, prism, set_parent, strut, wedge

I = PALETTE["items"]
KIND = {"srp": "weapon", "palcat": "weapon", "kopi": "weapon", "sekera": "weapon",
        "jiskra": "spell", "pyl": "spell", "prehoz": "spell", "skok": "spell", "vitr": "spell",
        "amulet": "relic", "krystal": "relic", "lampa": "relic", "koruna": "relic"}


def icon(id_: str) -> list:
    """Ikona kolem počátku, výška ~0.35."""
    wood, metal = material(I["wood"]), material(I["weapon"], roughness=0.4)
    blue, gold = material(I["spell"], emission=2.0), material(I["relic"], emission=1.2, roughness=0.35)
    if id_ == "srp":
        blade = [strut(f"srp_b{i}", (0.12 * math.cos(a0), 0, 0.2 + 0.12 * math.sin(a0)),
                       (0.12 * math.cos(a1), 0, 0.2 + 0.12 * math.sin(a1)), 0.02, 0.015, metal, sides=4)
                 for i, (a0, a1) in enumerate([(0.0, 0.9), (0.9, 1.8), (1.8, 2.6)])]
        return [box("srp_h", (0.03, 0.03, 0.18), wood, loc=(0.12, 0, 0.1)), *blade]
    if id_ == "palcat":
        return [box("pal_h", (0.035, 0.035, 0.26), wood, loc=(0, 0, 0.13)),
                hexa("pal_head", 0.08, 0.12, material("#8a8c86"), loc=(0, 0, 0.24)),
                *[prism(f"pal_s{i}", 4, 0.025, 0.0, 0.06, metal, loc=(0.07 * math.cos(a), 0.07 * math.sin(a), 0.3),
                        rot=(0, math.pi / 2, a)) for i, a in enumerate([k * math.pi / 3 for k in range(6)])]]
    if id_ == "kopi":
        return [box("kop_h", (0.03, 0.03, 0.34), wood, loc=(0, 0, 0.17)),
                wedge("kop_t", 0.08, 0.025, 0.16, metal, loc=(0, 0, 0.34)),
                hexa("kop_r", 0.03, 0.025, material("#3fd0c0", emission=2.0), loc=(0, 0, 0.3))]
    if id_ == "sekera":
        return [box("sek_h", (0.035, 0.035, 0.34), wood, loc=(0, 0, 0.17)),
                wedge("sek_b", 0.14, 0.03, 0.15, material("#e07a3a", emission=2.5), loc=(0.07, 0, 0.27), rot=(0, -math.pi / 2, 0))]
    if id_ == "jiskra":
        return [prism("jis_a", 5, 0.08, 0.0, 0.24, material("#ffb04a", emission=4.0), loc=(0, 0, 0.1)),
                prism("jis_b", 5, 0.05, 0.0, 0.16, material("#ffe08a", emission=5.0), loc=(0.05, 0.02, 0.12), rot=(0, -0.4, 0))]
    if id_ == "pyl":
        return [gem(f"pyl_{i}", 0.045, material("#e6f07a", emission=2.5), loc=(0.07 * math.cos(a), 0.07 * math.sin(a), 0.2 + 0.03 * (i % 2)), seed=i)
                for i, a in enumerate([k * math.pi / 3 for k in range(6)])] + [gem("pyl_c", 0.06, blue, loc=(0, 0, 0.22), seed=9)]
    if id_ == "prehoz":  # přesýpací hodiny osudu
        return [prism("pre_lo", 6, 0.1, 0.0, 0.14, blue, loc=(0, 0, 0.08)),
                prism("pre_hi", 6, 0.0, 0.1, 0.14, blue, loc=(0, 0, 0.22)),
                hexa("pre_b", 0.11, 0.02, wood, loc=(0, 0, 0.06)), hexa("pre_t", 0.11, 0.02, wood, loc=(0, 0, 0.36))]
    if id_ == "skok":  # spirála kořene
        return [strut(f"sko_{i}", (0.1 * math.cos(i * 0.9), 0.1 * math.sin(i * 0.9), 0.08 + i * 0.04),
                      (0.1 * math.cos((i + 1) * 0.9), 0.1 * math.sin((i + 1) * 0.9), 0.08 + (i + 1) * 0.04), 0.025, 0.02,
                      material("#6a4a2a"), overlap=0.03) for i in range(7)] + [gem("sko_g", 0.05, blue, loc=(0, 0, 0.22), seed=3)]
    if id_ == "vitr":
        return [wedge(f"vit_{i}", 0.26 - i * 0.05, 0.02, 0.06, blue, loc=(-0.02 * i, 0, 0.12 + i * 0.08), rot=(0, math.pi / 2, 0.3 * i))
                for i in range(3)]
    if id_ == "amulet":
        return [hexa("amu", 0.1, 0.03, gold, loc=(0, 0, 0.2), rot=(math.pi / 2, 0, 0)),
                hexa("amu_g", 0.045, 0.04, material("#3fd0c0", emission=2.0), loc=(0, -0.005, 0.2), rot=(math.pi / 2, 0, 0)),
                box("amu_c", (0.02, 0.02, 0.1), gold, loc=(0, 0, 0.3))]
    if id_ == "krystal":
        return [prism("kry_lo", 6, 0.0, 0.09, 0.12, material("#d050a0", emission=2.5), loc=(0, 0, 0.08)),
                prism("kry_hi", 6, 0.09, 0.0, 0.2, material("#d050a0", emission=2.5), loc=(0, 0, 0.2)),
                hexa("kry_r", 0.11, 0.03, gold, loc=(0, 0, 0.18))]
    if id_ == "lampa":
        return [hexa("lam_b", 0.08, 0.03, gold, loc=(0, 0, 0.06)),
                prism("lam_g", 6, 0.06, 0.07, 0.14, material("#ffe08a", emission=4.0), loc=(0, 0, 0.09)),
                prism("lam_t", 6, 0.09, 0.0, 0.08, gold, loc=(0, 0, 0.23)),
                *[box(f"lam_p{i}", (0.015, 0.015, 0.14), gold, loc=(0.075 * math.cos(a), 0.075 * math.sin(a), 0.16))
                  for i, a in enumerate([k * math.pi / 3 for k in range(6)])]]
    if id_ == "koruna":
        return [prism("kor_b", 6, 0.12, 0.13, 0.07, gold, loc=(0, 0, 0.1), twist=math.pi / 6),
                *[prism(f"kor_s{i}", 4, 0.03, 0.0, 0.1, gold, loc=(0.12 * math.cos(a), 0.12 * math.sin(a), 0.17))
                  for i, a in enumerate([k * math.pi / 3 + math.pi / 6 for k in range(6)])],
                gem("kor_g", 0.035, material("#d0423a", emission=1.5), loc=(0, -0.125, 0.135), seed=2)]
    raise KeyError(id_)


def build():
    root = empty("items")
    stone = material("#8a8f80")
    n = len(KIND)
    for i, (id_, kind) in enumerate(KIND.items()):
        glow = material(I[kind], emission=2.5)
        node = empty(f"item_{id_}")
        set_parent(node, root)
        pieces = [hexa(f"{id_}_ped", 0.2, 0.07, stone, loc=(0, 0, 0)),
                  hexa(f"{id_}_ring", 0.205, 0.018, glow, loc=(0, 0, 0.02)),  # svítící proužek po obvodu
                  *icon(id_)]
        # ikona nad podstavcem
        obj = assembly(f"item_{id_}_mesh", [pieces[0], pieces[1], *[_lift(p) for p in pieces[2:]]])
        set_parent(obj, node)
        # pro náhled v řadách po 5; klient si uzel přesune (pozice uzlu = jen náhled)
        node.location = ((i % 5 - 2) * 0.55 + (i // 5) * 0.12, (i // 5) * 0.7 - 0.6, 0)
    return {"root": root, "height": 0.7, "distance": 3.6}


def _lift(o):
    o.location.z += 0.07
    return o
