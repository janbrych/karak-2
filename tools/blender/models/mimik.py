"""Lišejníkový mimik – truhla porostlá lišejníkem, víko se otevře jako tlama se zuby."""
import math
import random

from lib import PALETTE, chest, empty, figure_base, gem, material, platform, prism, set_parent, wedge

C = PALETTE["monsters"]["mimik"]
H, D = 0.3, 0.42  # výška těla a hloubka truhly (stejné jako výchozí v chest())


def build():
    lichen, eye, tooth = material(C["second"]), material(C["eye"], emission=3.5), material("#efe6cf")
    root = empty("mimik")
    set_parent(figure_base("#3a2a1c"), root)
    rnd = random.Random(3)
    front = -D / 2 + 0.03
    teeth_lo = [wedge(f"tooth_lo{i}", 0.07, 0.03, 0.08, tooth, loc=(-0.22 + i * 0.11, front, H)) for i in range(5)]
    tongue = prism("tongue", 6, 0.12, 0.08, 0.04, material("#b0403a"), loc=(0, -0.02, H - 0.02))
    # horní zuby visí z víka dolů (víko postavené zavřené, pak se otevře)
    teeth_up = [wedge(f"tooth_up{i}", 0.07, 0.03, 0.08, tooth, loc=(-0.165 + i * 0.11, front, H + 0.005),
                      rot=(math.pi, 0, 0)) for i in range(4)]
    eyes = [gem("eye_l", 0.045, eye, loc=(0.13, -D / 2 + 0.01, H + 0.09), seed=1),
            gem("eye_r", 0.045, eye, loc=(-0.13, -D / 2 + 0.01, H + 0.09), seed=2)]
    moss = [gem(f"moss_{i}", rnd.uniform(0.04, 0.07), lichen,
                loc=(rnd.uniform(-0.24, 0.24), rnd.uniform(-0.12, 0.12), H + 0.15), seed=10 + i) for i in range(9)]
    moss_side = [gem(f"mside_{i}", rnd.uniform(0.03, 0.05), lichen,
                     loc=(rnd.choice([-0.31, 0.31]), rnd.uniform(-0.15, 0.15), rnd.uniform(0.05, 0.25)), seed=30 + i)
                 for i in range(5)]
    chest("mimik_chest", C["main"], "#7a7c76", open_angle=1.0, parent=root,
          body_extra=teeth_lo + [tongue] + moss_side, lid_extra=teeth_up + eyes + moss)
    platform(rings=1, seed=25)
    return {"root": root, "height": 0.8, "animate": True}
