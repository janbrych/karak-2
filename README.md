# karak-2 – Sežeru háže jako jerky

Online multiplayer dungeon-crawler s low-poly 3D grafikou (hexagonové plošiny, hranaté figurky).
Vlastní svět (zarostlé chrámy hub), postavy a pravidla – viz [docs/SVET.md](docs/SVET.md).

## Stack (plán)
- Klient: Vite + TypeScript + React Three Fiber (Three.js)
- Server: Node + Colyseus (autoritativní – místnosti, tahy, kostky)
- Modely: Blender (Python skripty → .glb), dlaždice procedurálně v kódu
- Hosting: klient na GitHub Pages / Cloudflare Pages, server na Fly.io
