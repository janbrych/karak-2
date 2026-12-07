"""Vykreslí paletu z client/src/scene/palette.json do docs/img/paleta.svg (krok 4.1)."""
import json
import pathlib

root = pathlib.Path(__file__).resolve().parent.parent
pal = json.loads((root / "client/src/scene/palette.json").read_text())

rows: list[tuple[str, list[tuple[str, str]]]] = [
    ("Kámen", [(f"podlaha {i+1}", c) for i, c in enumerate(pal["stone"]["floor"])] + [("mech", pal["stone"]["moss"])]),
    ("Houby", list(pal["mushroom"].items())),
    ("Dlaždice", [(k, v["floor"]) for k, v in pal["tiles"].items()]),
    ("Záře", [(k, v["glow"]) for k, v in pal["tiles"].items() if "glow" in v]),
    ("Hrdinové", [(k, v["main"]) for k, v in pal["heroes"].items()]),
    ("Příšery", [(k, v["main"]) for k, v in pal["monsters"].items()]),
    ("Předměty", list(pal["items"].items())),
]

W, SW, ROW = 960, 92, 92
height = 40 + ROW * len(rows)
out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{height}" font-family="system-ui,sans-serif">',
       f'<rect width="100%" height="100%" fill="{pal["background"]}"/>',
       f'<text x="16" y="26" fill="#e8eadf" font-size="18" font-weight="700">Paleta – Sežeru haze jako jerky</text>']
for i, (title, items) in enumerate(rows):
    y = 44 + i * ROW
    out.append(f'<text x="16" y="{y + 36}" fill="#b9c4a4" font-size="13">{title}</text>')
    for j, (name, color) in enumerate(items):
        x = 110 + j * 76
        # šestiúhelník (plochý vrch) jako vzorek
        cx, cy, r = x + 36, y + 30, 28
        pts = " ".join(f"{cx + r * c:.1f},{cy + r * s:.1f}" for c, s in
                       [(1, 0), (0.5, 0.866), (-0.5, 0.866), (-1, 0), (-0.5, -0.866), (0.5, -0.866)])
        out.append(f'<polygon points="{pts}" fill="{color}" stroke="#000" stroke-opacity="0.35"/>')
        out.append(f'<text x="{cx}" y="{y + 76}" fill="#e8eadf" font-size="10" text-anchor="middle">{name}</text>')
        out.append(f'<text x="{cx}" y="{y + 87}" fill="#8f9b7b" font-size="9" text-anchor="middle">{color}</text>')
out.append("</svg>")
(root / "docs/img/paleta.svg").write_text("\n".join(out))
print("docs/img/paleta.svg")
