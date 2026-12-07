"""Mirra, bylinkářka – zelená kápě z hranatých listů, proutěný košík, hůl s oranžovou houbou."""
import math

from lib import PALETTE, SHOULDER_Z, NECK_Z, assembly, box, gem, hexa, humanoid, material, platform, prism, wedge

C = PALETTE["heroes"]["mirra"]
M = PALETTE["mushroom"]


def build():
    green, leaf, wood, skin = material(C["main"]), material("#4f8a2e"), material(C["second"]), material(C["skin"])
    glow = material(M["orange"], emission=2.5)
    leaves = [wedge(f"leaf_{i}", 0.12, 0.05, 0.16, leaf, loc=(0.2 * math.cos(a), 0.2 * math.sin(a), 0.72),
                    rot=(0.5 * math.sin(a), -0.5 * math.cos(a), a + math.pi / 2))
              for i, a in enumerate([k * math.pi / 3 + 0.3 for k in range(6)])]
    fig = humanoid(
        "mirra", C, width=0.95, robe=C["main"], sleeve=C["main"],
        torso=[prism("torso", 6, 0.17, 0.22, 0.36, green, loc=(0, 0, 0.46)),
               box("belt", (0.36, 0.3, 0.04), wood, loc=(0, 0, 0.5)), *leaves],
        head=[prism("face", 6, 0.12, 0.11, 0.18, skin, loc=(0, 0, NECK_Z + 0.02)),
              # kápě: šestiboký jehlan z listů
              prism("hood", 6, 0.17, 0.0, 0.34, green, loc=(0, 0.03, NECK_Z + 0.02), twist=math.pi / 6),
              box("eyes", (0.12, 0.02, 0.025), material("#2a2c26"), loc=(0, -0.11, NECK_Z + 0.12))],
        hand_l=[  # proutěný košík u boku
            prism("basket", 6, 0.1, 0.12, 0.12, wood, loc=(0.3, -0.02, SHOULDER_Z - 0.5)),
            gem("herb", 0.05, leaf, loc=(0.3, -0.02, SHOULDER_Z - 0.37), seed=5),
        ],
        hand_r=[assembly("staff", [  # hůl zakončená svítící oranžovou houbou
            hexa("shaft", 0.025, 1.0, wood, loc=(0, 0, -0.3)),
            prism("stem", 6, 0.035, 0.03, 0.06, material(M["cap"]), loc=(0, 0, 0.7)),
            prism("cap", 6, 0.11, 0.015, 0.09, glow, loc=(0, 0, 0.76)),
        ], loc=(-0.25, -0.06, SHOULDER_Z - 0.34))],
    )
    platform(rings=1, seed=11)
    return {"root": fig["root"], "height": 1.5, "animate": True}
