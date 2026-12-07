"""Muchomůrkový obr – velká postava s červeným tečkovaným kloboukem, ruce jako kmeny."""
import math

from lib import PALETTE, NECK_Z, SHOULDER_Z, box, gem, hexa, humanoid, material, platform, prism

C = PALETTE["monsters"]["obr"]
SCALE = 1.45


def trunk(name: str, x: float) -> list:
    bark = material(C["second"])
    return [hexa(f"{name}_trunk", 0.11, 0.42, bark, loc=(x, 0, SHOULDER_Z - 0.62)),
            prism(f"{name}_fist", 6, 0.13, 0.1, 0.1, bark, loc=(x, 0, SHOULDER_Z - 0.66)),
            prism(f"{name}_twig", 4, 0.025, 0.0, 0.12, bark, loc=(x + 0.09, 0, SHOULDER_Z - 0.35), rot=(0, 0.9, 0))]


def build():
    red, stem, spot = material(C["main"]), material("#e6d8b8"), material("#f6f0e0")
    eye = material(C["eye"], emission=3.0)
    spots = [gem(f"spot_{i}", 0.035, spot, loc=(0.24 * math.cos(a), 0.24 * math.sin(a), NECK_Z + 0.2), seed=i)
             for i, a in enumerate([k * math.pi / 3 for k in range(6)])] + [gem("spot_top", 0.04, spot, loc=(0, 0, NECK_Z + 0.33), seed=9)]
    fig = humanoid(
        "obr", {"main": "#e6d8b8", "second": C["second"], "skin": "#e6d8b8"}, width=1.35, sleeve=C["second"],
        torso=[prism("torso", 6, 0.26, 0.3, 0.38, stem, loc=(0, 0, 0.44)),
               box("moss_belt", (0.55, 0.45, 0.06), material("#5a7a3a"), loc=(0, 0, 0.5))],
        head=[prism("face", 6, 0.14, 0.13, 0.16, stem, loc=(0, 0, NECK_Z)),
              prism("cap", 6, 0.36, 0.06, 0.26, red, loc=(0, 0, NECK_Z + 0.12), twist=math.pi / 6),
              *spots,
              gem("eye_l", 0.03, eye, loc=(0.06, -0.13, NECK_Z + 0.08), seed=21),
              gem("eye_r", 0.03, eye, loc=(-0.06, -0.13, NECK_Z + 0.08), seed=22)],
        hand_l=trunk("arm_l", 0.35), hand_r=trunk("arm_r", -0.35),
    )
    fig["root"].scale = (SCALE,) * 3
    platform(rings=1, seed=26)
    return {"root": fig["root"], "height": 1.4 * SCALE, "animate": True}
