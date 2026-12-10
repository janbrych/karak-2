# Sežeru haze jako jerky

**Online hra pro 2–5 hráčů v prohlížeči** – školní replika deskové hry Karak II (mechaniky), s vlastním světem,
jmény a grafikou. Hrdinové objevují houbovou krajinu, porážejí skupiny příšer a berou jejich kořist, sbírají
suroviny, staví si město a najímají armádu. Body dávají jantary; kdo porazí Houbovou královnu, bere ten největší.

Low-poly 3D svět ze šestiúhelníků, vlastní svět, postavy i pravidla ([svět](docs/SVET.md), [pravidla](docs/PRAVIDLA.md)).

![Rozehraná hra](docs/img/6.2-cela-hra.jpg)

## Hrát
- **Online:** `https://janbrych.github.io/karak-2/` _(zapne se po nasazení – [docs/NASAZENI.md](docs/NASAZENI.md))_
- **Appka do počítače** (plná grafika, hraje se i bez internetu): instalačky pro Mac / Windows / Linux sestaví
  GitHub Actions → **Desktop** → _Run workflow_ (soubory v „Artifacts“), nebo lokálně `npm run desktop:dist`.
  Spustit bez instalace: `npm run desktop`. Víc v [docs/DESKTOP.md](docs/DESKTOP.md).
- **Lokálně:** viz [Spuštění](#spuštění-lokálně) níž, pak http://localhost:5173

Jak se hraje: jeden hráč založí hru a pošle kamarádům **4místný kód** (nebo odkaz). Každý si vybere hrdinu,
hostitel spustí hru. Chybí kamarádi? Hostitel přidá 🤖 **počítačového hráče**. Pravidla na jednu obrazovku
ukáže ve hře tlačítko ❔, plná pravidla jsou v [docs/PRAVIDLA.md](docs/PRAVIDLA.md).

## Co hra umí
| | |
|---|---|
| 🌐 **Online multiplayer** | autoritativní server (Colyseus) – pravidla a kostky hlídá server, podvádět nejde; návrat po výpadku spojení |
| 🧱 **3D ze šestiúhelníků** | 6 hrdinů, 8 skupin příšer + královna, 14 typů dílků (louka, les, skály) – modely z Python skriptů v Blenderu |
| 🎲 **Bitvy** | kostky mečů a lebek pro hrdinu i oddíly, přesná šance na výhru předem, síla a kořist příšer vidět nad dílkem |
| 🏰 **Město a armáda** | sběr surovin, město, 6 budov, najímání oddílů – sláva určuje velikost armády |
| 🤖 **Počítačoví hráči** | hostitel je přidá v lobby; za odpojeného hráče dohraje tah autopilot (s odpočtem) |
| 😂 **Rychlé reakce** | 👍 😱 😂 🔥 💀 🍄 – bublina nad hrdinou |
| 📱 **Mobil** | dotykové ovládání, nižší kvalita grafiky na slabých zařízeních |
| ♿ **Přístupnost** | ikony na cílech (nejen barvy), hlasitost, „Méně animací“, klávesové zkratky |
| 🖥 **Appka do počítače** | Electron s vestavěným serverem: sám proti počítači offline, kamarádi na stejné Wi-Fi v prohlížeči, nebo online; ultra grafika |
| 🔊 **Zvuk** | zvuky a hudba generované v prohlížeči (Web Audio), žádné soubory |

## Snímky
| Lobby s počítačovými hráči | Celá deska (klávesa H) |
|---|---|
| ![Lobby](docs/img/z8-pocitacovi-hraci.jpg) | ![Celá deska](docs/img/z7-cela-deska.jpg) |
| **Souboj a HUD** | **Konec hry** |
| ![HUD](docs/img/5.7-hud.jpg) | ![Konec](docs/img/5.10-konec.jpg) |
| **Nastavení a ikony cílů** | **Mobil** |
| ![Nastavení](docs/img/z10-nastaveni-ikony.jpg) | ![Mobil](docs/img/5.12-mobil.jpg) |

Další snímky z každého kroku jsou v [docs/img](docs/img) a v dokumentaci jednotlivých větví.

## Spuštění lokálně
Potřebuješ Node.js 22+.

```bash
npm install
npm run dev        # server (ws://localhost:2567) + klient (http://localhost:5173)
npm test           # všechny testy (pravidla, server, multiplayer, klient)
npm run coverage   # testy + pokrytí kódu
npm run typecheck  # kontrola typů ve všech balíčcích
npm run build      # produkční build klienta a serveru
```

Multiplayer na jednom počítači: otevři http://localhost:5173 ve více oknech, v jednom založ hru,
v dalších zadej kód (nebo otevři odkaz `?kod=XXXX`). Nebo v lobby přidej počítačové hráče.
Testovací boti zvenku (náhodné tahy přes síť): `npx tsx tools/bots.ts KOD 2`.

Ukázky grafiky: [?galerie](http://localhost:5173/?galerie) (figurky, animace) · [?dlazdice](http://localhost:5173/?dlazdice) (dlaždice, spory) ·
[?kostky](http://localhost:5173/?kostky) (hod kostkami) · [?konec](http://localhost:5173/?konec) (obrazovka konce).
Modely se staví z Python skriptů v Blenderu: `npm run models`. Server žije: http://localhost:2567/health.

## Struktura
| Složka | Co obsahuje |
|---|---|
| `shared/` | pravidla hry a datový model – stejný kód běží na serveru i v klientu |
| `server/` | Colyseus server – místnosti, lobby, ověřování tahů, počítačoví hráči, autopilot |
| `client/` | Vite + React + React Three Fiber – 3D hra v prohlížeči |
| `desktop/` | appka do počítače (Electron) – okno s hrou + vestavěný herní server |
| `tools/` | Blender skripty (modely), balanční simulátor, testovací boti |
| `docs/` | pravidla, svět, architektura, testy, nasazení |

Jak to do sebe zapadá: [docs/ARCHITEKTURA.md](docs/ARCHITEKTURA.md).

## Dokumentace
- **Hra:** [Pravidla](docs/PRAVIDLA.md) · [Svět](docs/SVET.md) · [Balanc](docs/BALANC.md) · [Styl](docs/STYL.md)
- **Technika:** [Architektura](docs/ARCHITEKTURA.md) · [Datový model](docs/DATOVY-MODEL.md) · [Server](docs/SERVER.md) · [Klient](docs/KLIENT.md) · [Testy](docs/TESTY.md) · [Nasazení](docs/NASAZENI.md)
- **Projekt:** [Roadmapa](ROADMAP.md) · [10 vylepšení](docs/ZLEPSENI.md) · [Prezentace](docs/PREZENTACE.md)

## Stack
- Klient: Vite + TypeScript + React 19 + React Three Fiber (Three.js)
- Server: Node.js + Colyseus 0.18 (autoritativní – místnosti, tahy, kostky)
- Modely: Blender (Python skripty → .glb), dlaždice procedurálně v kódu
- Testy: Vitest (pravidla, server, multiplayer 2–5 hráčů, klient)
- Hosting: klient na GitHub Pages, server na Fly.io (Docker), CI v GitHub Actions
