# karak-2 – Sežeru haze jako jerky

Online multiplayer dungeon-crawler s low-poly 3D grafikou (hexagonové plošiny, hranaté figurky).
Vlastní svět (zarostlé chrámy hub), postavy a pravidla – viz [docs/SVET.md](docs/SVET.md).

## Spuštění lokálně
Potřebuješ Node.js 22+.

```bash
npm install
npm run dev        # server (ws://localhost:2567) + klient (http://localhost:5173)
npm test           # testy pravidel a serveru
npm run coverage   # testy + pokrytí kódu
npm run typecheck  # kontrola typů ve všech balíčcích
```

Pro test multiplayeru otevři http://localhost:5173 ve více oknech: v jednom založ hru,
v dalších zadej kód místnosti (nebo otevři odkaz `?kod=XXXX`).
Bez kamarádů pomůžou testovací boti: `npx tsx tools/bots.ts KOD 2` (připojí 2 boty, kteří hrají náhodně).

3D grafika zvlášť: [localhost:5173/?galerie](http://localhost:5173/?galerie) (všechny figurky, animace, rozpad příšery) a
[localhost:5173/?dlazdice](http://localhost:5173/?dlazdice) (11 typů dlaždic, odkrytí, spory a mlha).
Modely se staví z Python skriptů v Blenderu: `npm run models`.
Že server žije, ukáže http://localhost:2567/health.

![První scéna](docs/img/2.1-prvni-scena.png)

## Struktura
| Složka | Co obsahuje |
|---|---|
| `shared/` | Kód společný pro klienta i server – datový model a pravidla |
| `server/` | Colyseus server – místnosti, stav hry, validace tahů |
| `client/` | Vite + React + React Three Fiber – 3D hra v prohlížeči |
| `tools/` | Pomocné skripty (balanční simulátor) |
| `docs/` | Pravidla, svět, balanc |

## Dokumentace
- [Pravidla](docs/PRAVIDLA.md) · [Svět](docs/SVET.md) · [Balanc](docs/BALANC.md) · [Datový model](docs/DATOVY-MODEL.md) · [Testy](docs/TESTY.md) · [Server](docs/SERVER.md) · [Styl](docs/STYL.md) · [Klient](docs/KLIENT.md) · [Nasazení](docs/NASAZENI.md) · [Roadmapa](ROADMAP.md)

## Stack
- Klient: Vite + TypeScript + React Three Fiber (Three.js)
- Server: Node + Colyseus (autoritativní – místnosti, tahy, kostky)
- Modely: Blender (Python skripty → .glb), dlaždice procedurálně v kódu
- Hosting: klient na GitHub Pages / Cloudflare Pages, server na Fly.io
