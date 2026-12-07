"""
Borek, mechový rytíř (krok 4.3 – testovací figurka pro schválení stylu).
Mohutná zbroj z kamenných plátů porostlých mechem, šestiúhelníkový štít, krátký meč.
Postava je z oddělených částí s klouby (nohy, trup, hlava, ruce) kvůli animacím.
"""
import math

from lib import PALETTE, assembly, box, empty, figure_base, gem, hexa, material, part, platform, prism, set_parent, wedge

C = PALETTE["heroes"]["borek"]
STONE, MOSS, PALE, SKIN = material(C["main"]), material(C["second"]), material(C["accent"]), material(C["skin"])
DARK = material("#2a2c26")
METAL = material("#dfe3dc", roughness=0.45)


def build():
    root = empty("borek")
    base = figure_base(C["second"])
    set_parent(base, root)

    hip_z = 0.46
    legs = []
    for side, x in (("l", 0.12), ("r", -0.12)):
        leg = part(f"leg_{side}", [
            prism(f"thigh_{side}", 6, 0.085, 0.1, 0.22, STONE, loc=(x, 0, 0.2)),
            prism(f"boot_{side}", 6, 0.11, 0.09, 0.1, DARK, loc=(x, -0.02, 0.11)),
        ], pivot=(x, 0, hip_z), parent=root)
        legs.append(leg)

    body = part("body", [
        prism("skirt", 6, 0.21, 0.19, 0.08, MOSS, loc=(0, 0, 0.42)),
        prism("torso", 6, 0.21, 0.29, 0.34, STONE, loc=(0, 0, 0.48)),
        hexa("chest_plate", 0.16, 0.04, PALE, loc=(0, -0.2, 0.68), rot=(math.pi / 2, 0, 0)),
        prism("moss_top", 6, 0.27, 0.2, 0.05, MOSS, loc=(0, 0, 0.82)),
        prism("pauldron_l", 5, 0.12, 0.05, 0.12, STONE, loc=(0.27, 0, 0.78), rot=(0, 0.5, 0)),
        prism("pauldron_r", 5, 0.12, 0.05, 0.12, STONE, loc=(-0.27, 0, 0.78), rot=(0, -0.5, 0)),
        gem("moss_l", 0.05, MOSS, loc=(0.3, 0.02, 0.86), seed=1),
        gem("moss_r", 0.04, MOSS, loc=(-0.29, -0.03, 0.87), seed=2),
    ], pivot=(0, 0, hip_z), parent=root)

    head = part("head", [
        prism("neck", 6, 0.08, 0.08, 0.06, SKIN, loc=(0, 0, 0.86)),
        prism("helmet", 6, 0.15, 0.14, 0.2, STONE, loc=(0, 0, 0.9)),
        box("visor", (0.18, 0.02, 0.035), DARK, loc=(0, -0.138, 1.0)),
        prism("helmet_top", 6, 0.14, 0.04, 0.09, PALE, loc=(0, 0, 1.1)),
        gem("helmet_moss", 0.06, MOSS, loc=(0.04, 0.02, 1.17), seed=3),
    ], pivot=(0, 0, 0.88), parent=body)

    shoulder_z = 0.78
    arm_l = part("arm_l", [
        prism("upper_l", 6, 0.07, 0.08, 0.28, STONE, loc=(0.3, 0, shoulder_z - 0.28)),
        prism("hand_l", 6, 0.065, 0.065, 0.07, SKIN, loc=(0.3, 0, shoulder_z - 0.34)),
        # šestiúhelníkový štít před tělem
        hexa("shield", 0.24, 0.05, STONE, loc=(0.36, -0.12, shoulder_z - 0.27), rot=(math.pi / 2, 0, 0.2)),
        hexa("shield_rim", 0.15, 0.03, MOSS, loc=(0.37, -0.165, shoulder_z - 0.27), rot=(math.pi / 2, 0, 0.2)),
        hexa("shield_boss", 0.06, 0.04, PALE, loc=(0.375, -0.19, shoulder_z - 0.27), rot=(math.pi / 2, 0, 0.2)),
    ], pivot=(0.3, 0, shoulder_z), parent=body)

    arm_r = part("arm_r", [
        prism("upper_r", 6, 0.07, 0.08, 0.28, STONE, loc=(-0.3, 0, shoulder_z - 0.28)),
        prism("hand_r", 6, 0.065, 0.065, 0.07, SKIN, loc=(-0.3, 0, shoulder_z - 0.34)),
        # krátký meč (rukojeť v počátku, čepel nahoru), v ruce šikmo dopředu
        assembly("sword", [
            box("grip", (0.035, 0.035, 0.1), DARK, loc=(0, 0, -0.05)),
            box("guard", (0.15, 0.04, 0.03), PALE, loc=(0, 0, 0.05)),
            box("blade", (0.06, 0.018, 0.3), METAL, loc=(0, 0, 0.08)),
            wedge("tip", 0.06, 0.018, 0.07, METAL, loc=(0, 0, 0.38)),
        ], loc=(-0.33, -0.08, shoulder_z - 0.36), rot=(0.35, -0.55, 0)),
    ], pivot=(-0.3, 0, shoulder_z), parent=body)

    # náhled na kousku dlaždice (plošina se nevyváží)
    platform(rings=1, seed=4)
    return {"root": root, "height": 1.3, "parts": [base, *legs, body, head, arm_l, arm_r], "animate": True}
