"""Testovací model pipeline (4.2): sloupek z dlaždice s houbičkou."""
from lib import PALETTE, hexa, join, material, prism


def build():
    stone = PALETTE["stone"]["floor"][0]
    m = PALETTE["mushroom"]
    parts = [
        hexa("col", 0.46, 0.5, material(stone)),
        hexa("moss", 0.3, 0.04, material(PALETTE["stone"]["moss"]), loc=(0.08, 0.05, 0.5)),
        prism("stem", 6, 0.06, 0.05, 0.22, material(m["cap"]), loc=(0.1, 0.05, 0.5)),
        prism("cap", 6, 0.16, 0.02, 0.12, material(m["orange"], emission=1.5), loc=(0.1, 0.05, 0.7)),
    ]
    return {"root": join("test_hex", parts), "height": 0.8}
