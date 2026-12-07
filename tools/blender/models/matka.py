"""Sporová matka – nafouklá fialová houba na pavoučích nohách, z pórů práší spory."""
import math
import random

from lib import PALETTE, empty, figure_base, gem, hexa, material, part, platform, prism, set_parent, strut

C = PALETTE["monsters"]["matka"]
BODY_Z = 0.62


def build():
    purple, dark, pore = material(C["main"]), material(C["second"]), material(C["eye"], emission=2.0)
    root = empty("matka")
    set_parent(figure_base("#2a1f33", ), root)
    root_legs = []
    for i in range(6):
        a = i * math.pi / 3 + math.pi / 6
        ca, sa = math.cos(a), math.sin(a)
        # stehno nahoru a ven, holeň dolů na podstavec
        knee = (0.46 * ca, 0.46 * sa, BODY_Z + 0.2)
        foot = (0.58 * ca, 0.58 * sa, 0.08)
        hip = (0.18 * ca, 0.18 * sa, BODY_Z)
        root_legs.append(part(f"leg_{i}", [strut(f"thigh_{i}", hip, knee, 0.035, 0.03, dark), strut(f"shin_{i}", knee, foot, 0.03, 0.012, dark),
                                           gem(f"knee_{i}", 0.04, purple, loc=knee, seed=i)],
                              pivot=hip, parent=root))
    rnd = random.Random(5)
    pores = [hexa(f"pore_{i}", 0.03, 0.02, pore,
                  loc=(0.3 * math.cos(t), 0.3 * math.sin(t), BODY_Z + 0.2 + rnd.uniform(-0.06, 0.08)),
                  rot=(0, math.pi / 2, t)) for i, t in enumerate([k * 0.9 for k in range(7)])]
    body = part("body", [
        prism("belly", 6, 0.22, 0.32, 0.18, purple, loc=(0, 0, BODY_Z - 0.06), twist=math.pi / 6),
        prism("cap", 6, 0.32, 0.12, 0.26, purple, loc=(0, 0, BODY_Z + 0.12), twist=math.pi / 6),
        prism("crown", 6, 0.12, 0.0, 0.14, dark, loc=(0, 0, BODY_Z + 0.38), twist=math.pi / 6),
        *pores,
    ], pivot=(0, 0, BODY_Z), parent=root)
    part("head", [gem("eye_l", 0.05, pore, loc=(0.1, -0.3, BODY_Z + 0.06), seed=11),
                  gem("eye_r", 0.05, pore, loc=(-0.1, -0.3, BODY_Z + 0.06), seed=12),
                  gem("eye_c", 0.035, pore, loc=(0, -0.31, BODY_Z + 0.15), seed=13)],
         pivot=(0, -0.28, BODY_Z + 0.1), parent=body)
    platform(rings=1, seed=27)
    return {"root": root, "height": 1.1, "animate": True}
