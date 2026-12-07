"""Plíživá bedla – malá hnědá houba s hranatým kloboukem a dvěma nožkami."""
import math

from lib import PALETTE, box, figure_base, hexa, material, part, platform, prism, set_parent, empty

C = PALETTE["monsters"]["bedla"]


def build():
    cap, stem, eye = material(C["main"]), material(C["second"]), material(C["eye"], emission=3.0)
    root = empty("bedla")
    set_parent(figure_base("#4a3a28"), root)
    for side, x in (("l", 0.09), ("r", -0.09)):
        part(f"leg_{side}", [
            prism(f"leg_{side}", 6, 0.05, 0.06, 0.16, stem, loc=(x, 0, 0.1)),
            box(f"foot_{side}", (0.1, 0.14, 0.04), stem, loc=(x, -0.02, 0.1)),
        ], pivot=(x, 0, 0.26), parent=root)
    body = part("body", [prism("stem", 6, 0.14, 0.11, 0.28, stem, loc=(0, 0, 0.24))], pivot=(0, 0, 0.26), parent=root)
    part("head", [
        prism("cap", 6, 0.34, 0.08, 0.22, cap, loc=(0, 0, 0.48), twist=math.pi / 6),
        prism("gills", 6, 0.3, 0.3, 0.03, stem, loc=(0, 0, 0.46), twist=math.pi / 6),
        hexa("eye_l", 0.035, 0.03, eye, loc=(0.055, -0.115, 0.4), rot=(math.pi / 2, 0, 0)),
        hexa("eye_r", 0.035, 0.03, eye, loc=(-0.055, -0.115, 0.4), rot=(math.pi / 2, 0, 0)),
    ], pivot=(0, 0, 0.46), parent=body)
    platform(rings=1, seed=21)
    return {"root": root, "height": 0.8, "animate": True}
