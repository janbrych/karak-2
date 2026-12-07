"""Žár, plamenný mnich – červenooranžové roucho, holá hlava, ruce obalené plamenem."""
import math

from lib import PALETTE, SHOULDER_Z, NECK_Z, box, gem, humanoid, material, platform, prism

C = PALETTE["heroes"]["zar"]


def flame(name: str, x: float, z: float) -> list:
    """Plamen kolem ruky: tři svítící jehlany."""
    hot, core = material(C["accent"], emission=4.0), material("#ffe08a", emission=5.0)
    return [
        prism(f"{name}_a", 5, 0.12, 0.0, 0.32, hot, loc=(x, -0.02, z - 0.04)),
        prism(f"{name}_b", 5, 0.08, 0.0, 0.22, core, loc=(x + 0.04, -0.04, z - 0.02), rot=(0.2, -0.3, 0)),
        prism(f"{name}_c", 5, 0.07, 0.0, 0.2, hot, loc=(x - 0.04, 0.02, z - 0.02), rot=(-0.2, 0.3, 0.4)),
    ]


def build():
    robe, sash, skin = material(C["main"]), material(C["second"]), material(C["skin"])
    hand_z = SHOULDER_Z - 0.34
    fig = humanoid(
        "zar", C, width=1.0, robe=C["main"], sleeve=C["main"],
        torso=[prism("torso", 6, 0.18, 0.23, 0.36, robe, loc=(0, 0, 0.46)),
               box("sash", (0.07, 0.4, 0.035), sash, loc=(0, 0, 0.58), rot=(0, -0.7, 0)),
               box("belt", (0.36, 0.3, 0.05), sash, loc=(0, 0, 0.49)),
               gem("bead1", 0.03, material("#3a2a1c"), loc=(0.06, -0.21, 0.74), seed=1),
               gem("bead2", 0.03, material("#3a2a1c"), loc=(-0.06, -0.21, 0.74), seed=2)],
        head=[prism("skull", 6, 0.13, 0.11, 0.21, skin, loc=(0, 0, NECK_Z + 0.02)),  # holá hlava
              prism("top", 6, 0.11, 0.04, 0.05, skin, loc=(0, 0, NECK_Z + 0.23)),
              box("brows", (0.12, 0.02, 0.02), material("#3a2a1c"), loc=(0, -0.12, NECK_Z + 0.15)),
              box("mark", (0.025, 0.02, 0.04), material(C["accent"], emission=2.0), loc=(0, -0.12, NECK_Z + 0.19))],
        hand_l=flame("flame_l", 0.26, hand_z),
        hand_r=flame("flame_r", -0.26, hand_z),
    )
    platform(rings=1, seed=14)
    return {"root": fig["root"], "height": 1.4, "animate": True}
