"""Plesnivý kostlivec – hranatý kostlivec v rezavé zbroji strážců, z očí mu raší houbičky."""
import math

from lib import PALETTE, NECK_Z, SHOULDER_Z, assembly, box, gem, humanoid, material, platform, prism, wedge

C = PALETTE["monsters"]["kostlivec"]


def build():
    bone, rust, eye = material(C["main"]), material(C["second"]), material(C["eye"], emission=3.0)
    dark = material("#1a1d18")
    ribs = [box(f"rib_{i}", (0.26 - i * 0.02, 0.16, 0.025), bone, loc=(0, -0.01, 0.6 + i * 0.05)) for i in range(4)]
    fig = humanoid(
        "kostlivec", {"main": C["second"], "second": C["main"], "skin": C["main"]}, width=0.85, sleeve=C["main"],
        torso=[prism("spine", 6, 0.04, 0.04, 0.36, bone, loc=(0, 0.05, 0.46)), *ribs,
               prism("plate", 6, 0.2, 0.22, 0.12, rust, loc=(0, 0, 0.46)),  # rezavý opasek / sukně zbroje
               box("pauldron", (0.5, 0.16, 0.06), rust, loc=(0, 0, 0.8), bevel=0.01)],
        head=[box("skull", (0.18, 0.18, 0.17), bone, loc=(0, 0, NECK_Z + 0.1), bevel=0.02),
              box("jaw", (0.13, 0.12, 0.05), bone, loc=(0, -0.03, NECK_Z + 0.0)),
              box("socket_l", (0.05, 0.02, 0.04), dark, loc=(0.045, -0.09, NECK_Z + 0.12)),
              box("socket_r", (0.05, 0.02, 0.04), dark, loc=(-0.045, -0.09, NECK_Z + 0.12)),
              gem("eye_l", 0.018, eye, loc=(0.045, -0.1, NECK_Z + 0.12), seed=1),
              gem("eye_r", 0.018, eye, loc=(-0.045, -0.1, NECK_Z + 0.12), seed=2),
              # houbičky rašící z očnic
              prism("shroom_l", 6, 0.04, 0.0, 0.04, material(C["eye"], emission=1.5), loc=(0.07, -0.11, NECK_Z + 0.15)),
              prism("shroom_r", 6, 0.035, 0.0, 0.035, material(C["eye"], emission=1.5), loc=(-0.07, -0.1, NECK_Z + 0.16)),
              prism("helm", 6, 0.12, 0.06, 0.07, rust, loc=(0, 0, NECK_Z + 0.18))],
        hand_r=[assembly("blade", [
            box("grip", (0.03, 0.03, 0.1), dark, loc=(0, 0, -0.05)),
            box("guard", (0.14, 0.04, 0.03), rust, loc=(0, 0, 0.05)),
            wedge("edge", 0.07, 0.025, 0.45, material("#8a6a4a"), loc=(0, 0, 0.07)),
        ], loc=(-0.22, -0.07, SHOULDER_Z - 0.37), rot=(0.45, 0, 0))],
    )
    platform(rings=1, seed=24)
    return {"root": fig["root"], "height": 1.3, "animate": True}
