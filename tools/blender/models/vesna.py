"""Vesna, sporová lovkyně – štíhlá, kožená zbroj, maska s tyrkysovými skly, foukačka přes záda."""
import math

from lib import PALETTE, SHOULDER_Z, NECK_Z, assembly, box, hexa, humanoid, material, platform, prism, wedge

C = PALETTE["heroes"]["vesna"]


def build():
    leather, dark, skin = material(C["main"]), material(C["second"]), material(C["skin"])
    glass = material(C["accent"], emission=2.0)
    fig = humanoid(
        "vesna", C, width=0.85, sleeve=C["second"],
        torso=[prism("torso", 6, 0.15, 0.2, 0.36, leather, loc=(0, 0, 0.46)),
               box("strap", (0.06, 0.34, 0.03), dark, loc=(0, 0, 0.62), rot=(0, 0.75, 0)),
               box("belt", (0.3, 0.26, 0.04), dark, loc=(0, 0, 0.5))],
        head=[prism("skull", 6, 0.12, 0.11, 0.2, skin, loc=(0, 0, NECK_Z + 0.02)),
              prism("hair", 6, 0.13, 0.1, 0.12, dark, loc=(0, 0.02, NECK_Z + 0.12)),
              wedge("ponytail", 0.06, 0.05, 0.2, dark, loc=(0, 0.13, NECK_Z + 0.16), rot=(2.4, 0, 0)),
              # maska proti sporám se dvěma šestibokými skly
              box("mask", (0.2, 0.05, 0.1), dark, loc=(0, -0.1, NECK_Z + 0.04)),
              hexa("glass_l", 0.035, 0.02, glass, loc=(0.045, -0.13, NECK_Z + 0.14), rot=(math.pi / 2, 0, 0)),
              hexa("glass_r", 0.035, 0.02, glass, loc=(-0.045, -0.13, NECK_Z + 0.14), rot=(math.pi / 2, 0, 0)),
              prism("filter", 6, 0.04, 0.03, 0.05, material("#5a5e60"), loc=(0, -0.13, NECK_Z + 0.02), rot=(math.pi / 2, 0, 0))],
        hand_r=[box("dart", (0.015, 0.015, 0.12), material("#d8d2bf"), loc=(-0.22, -0.04, SHOULDER_Z - 0.4))],
        back=[assembly("blowpipe", [  # dlouhá foukačka šikmo přes záda
            hexa("pipe", 0.025, 1.0, material("#a07a4a"), loc=(0, 0, -0.5)),
            hexa("ring1", 0.034, 0.04, glass, loc=(0, 0, 0.3)),
            hexa("ring2", 0.034, 0.04, dark, loc=(0, 0, -0.35)),
        ], loc=(0, 0.17, 0.66), rot=(0, 0.75, 0))],
    )
    platform(rings=1, seed=12)
    return {"root": fig["root"], "height": 1.4, "animate": True}
