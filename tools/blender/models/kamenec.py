"""Kamenec, chrámový strážník – starý strážce v šedém plášti, kamenná maska, těžké kopí s runami."""
import math

from lib import PALETTE, SHOULDER_Z, NECK_Z, assembly, box, hexa, humanoid, material, platform, prism, wedge

C = PALETTE["heroes"]["kamenec"]


def build():
    cloak, dark, stone = material(C["main"]), material(C["second"]), material("#b8bcb0")
    rune = material(C["accent"], emission=2.2)
    fig = humanoid(
        "kamenec", C, width=1.05, robe=C["second"], sleeve=C["main"],
        torso=[prism("torso", 6, 0.19, 0.25, 0.36, cloak, loc=(0, 0, 0.46)),
               prism("mantle", 6, 0.3, 0.22, 0.1, cloak, loc=(0, 0, 0.76)),
               hexa("clasp", 0.04, 0.03, rune, loc=(0, -0.24, 0.78), rot=(math.pi / 2, 0, 0))],
        head=[prism("hood", 6, 0.15, 0.08, 0.3, cloak, loc=(0, 0.02, NECK_Z - 0.02)),
              # kamenná maska chrámu s průzory
              box("mask", (0.18, 0.05, 0.2), stone, loc=(0, -0.11, NECK_Z + 0.0), bevel=0.015),
              box("slit_l", (0.05, 0.02, 0.018), material("#1a1d18"), loc=(0.045, -0.14, NECK_Z + 0.13)),
              box("slit_r", (0.05, 0.02, 0.018), material("#1a1d18"), loc=(-0.045, -0.14, NECK_Z + 0.13)),
              hexa("forehead_rune", 0.02, 0.02, rune, loc=(0, -0.14, NECK_Z + 0.17), rot=(math.pi / 2, 0, 0))],
        hand_r=[assembly("spear", [  # těžké kopí s runami
            hexa("shaft", 0.03, 1.3, material("#5a4630"), loc=(0, 0, -0.45)),
            box("socket", (0.07, 0.07, 0.06), material("#9a9c96"), loc=(0, 0, 0.85)),
            wedge("head", 0.11, 0.035, 0.26, material("#c9ccc4"), loc=(0, 0, 0.91)),
            hexa("rune1", 0.035, 0.03, rune, loc=(0, 0, 0.55)),
            hexa("rune2", 0.035, 0.03, rune, loc=(0, 0, 0.35)),
        ], loc=(-0.28, -0.08, SHOULDER_Z - 0.34))],
    )
    platform(rings=1, seed=13)
    return {"root": fig["root"], "height": 1.6, "animate": True}
