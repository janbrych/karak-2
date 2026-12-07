"""Oltář svatyně – bílý kámen, svítící modrý krystal (léčení při odpočinku)."""
import math

from lib import empty, gem, hexa, material, part, platform, prism

BLUE = "#6fb3ff"


def build():
    stone, glow = material("#e8e6dc"), material(BLUE, emission=3.0)
    root = empty("oltar")
    part("altar", [
        hexa("step", 0.36, 0.08, stone, loc=(0, 0, 0)),
        prism("pillar", 6, 0.2, 0.15, 0.42, stone, loc=(0, 0, 0.08), twist=math.pi / 6),
        hexa("top", 0.24, 0.06, stone, loc=(0, 0, 0.5)),
        hexa("rune", 0.05, 0.02, glow, loc=(0, -0.19, 0.3), rot=(math.pi / 2, 0, 0)),
    ], pivot=(0, 0, 0), parent=root)
    part("crystal", [prism("crystal_lo", 6, 0.0, 0.09, 0.12, glow, loc=(0, 0, 0.62)),
                     prism("crystal_hi", 6, 0.09, 0.0, 0.2, glow, loc=(0, 0, 0.74))], pivot=(0, 0, 0.75), parent=root)
    platform(rings=1, seed=35)
    return {"root": root, "height": 1.0}
