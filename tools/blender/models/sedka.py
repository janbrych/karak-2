"""Šedka, lupička – tmavě fialový plášť s kapucí, šála přes obličej, dvě dýky, váček s paklíči."""
import math

from lib import PALETTE, SHOULDER_Z, NECK_Z, assembly, box, humanoid, material, platform, prism, wedge

C = PALETTE["heroes"]["sedka"]


def dagger(name: str, x: float) -> object:
    steel = material(C["accent"], roughness=0.4)
    return assembly(name, [
        box(f"{name}_grip", (0.03, 0.03, 0.08), material("#2a2c26"), loc=(0, 0, -0.04)),
        box(f"{name}_guard", (0.12, 0.04, 0.03), steel, loc=(0, 0, 0.04)),
        wedge(f"{name}_blade", 0.07, 0.02, 0.3, material("#e6e8f0", roughness=0.3), loc=(0, 0, 0.06)),
    ], loc=(x, -0.07, SHOULDER_Z - 0.37), rot=(0.5, 0, 0))


def build():
    cloak, dark, skin = material(C["main"]), material(C["second"]), material(C["skin"])
    fig = humanoid(
        "sedka", C, width=0.85, robe=C["main"], sleeve=C["second"],
        torso=[prism("torso", 6, 0.15, 0.2, 0.36, dark, loc=(0, 0, 0.46)),
               prism("cape", 6, 0.26, 0.2, 0.36, cloak, loc=(0, 0.04, 0.44)),
               box("belt", (0.3, 0.26, 0.04), material("#3a2a1c"), loc=(0, 0, 0.5)),
               # váček s paklíči
               box("pouch", (0.09, 0.06, 0.08), material("#6a4a2a"), loc=(0.14, -0.13, 0.46), bevel=0.01),
               box("pick", (0.012, 0.012, 0.07), material(C["accent"]), loc=(0.16, -0.15, 0.53), rot=(0, 0.3, 0))],
        head=[prism("face", 6, 0.11, 0.1, 0.18, skin, loc=(0, 0, NECK_Z + 0.02)),
              prism("hood", 6, 0.16, 0.0, 0.36, cloak, loc=(0, 0.03, NECK_Z), twist=math.pi / 6),
              box("scarf", (0.2, 0.08, 0.08), dark, loc=(0, -0.08, NECK_Z + 0.0)),
              box("eyes", (0.1, 0.02, 0.02), material("#e8e0ff", emission=1.2), loc=(0, -0.105, NECK_Z + 0.12))],
        hand_l=[dagger("dagger_l", 0.22)],
        hand_r=[dagger("dagger_r", -0.22)],
    )
    platform(rings=1, seed=15)
    return {"root": fig["root"], "height": 1.4, "animate": True}
