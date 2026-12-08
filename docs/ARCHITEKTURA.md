# Architektura (krok 8.4)

Hra má tři části v jednom repozitáři (npm workspaces). Pravidla jsou napsaná **jednou** v `shared/`
a používá je server (rozhoduje) i klient (ukazuje, co jde).

```mermaid
flowchart LR
    subgraph Prohlížeč["Prohlížeč hráče (client/)"]
        UI["React UI<br/>lobby, HUD, karta hrdiny, souboj"]
        Scene["3D scéna (React Three Fiber)<br/>deska, figurky, kostky, kamera"]
        Audio["Web Audio<br/>zvuky a hudba"]
    end
    subgraph Server["Server (server/) – Node.js + Colyseus"]
        Room["GameRoom<br/>lobby, tahy, autopilot, počítačoví hráči"]
    end
    subgraph Shared["shared/ – pravidla a datový model"]
        Rules["applyAction · legalActions · botChoice"]
        Content["obsah: hrdinové, příšery, předměty, dlaždice"]
    end
    Models["Blender skripty (tools/blender)"] -- ".glb modely" --> Scene
    UI -- "akce (WebSocket)" --> Room
    Room -- "změny stavu, události, povolené akce" --> UI
    Room --> Rules
    UI -. "typy, texty, šance" .-> Rules
    Rules --> Content
```

## Části

| Část | Technologie | Odpovědnost | Dokumentace |
|---|---|---|---|
| `shared/` | TypeScript, bez závislostí | datový model, pravidla (čisté funkce nad stavem), obsah hry, kontrola zpráv, veřejný pohled na stav | [DATOVY-MODEL.md](DATOVY-MODEL.md), [PRAVIDLA.md](PRAVIDLA.md) |
| `server/` | Node.js, Colyseus 0.18 | místnosti a kódy, lobby, ověření každé akce, kostky (kryptografická náhoda), synchronizace stavu, návrat po výpadku, autopilot, počítačoví hráči | [SERVER.md](SERVER.md) |
| `client/` | Vite, React 19, three.js, R3F, drei | 3D deska a figurky, ovládání, HUD, animace událostí, zvuk, mobil, nastavení | [KLIENT.md](KLIENT.md) |
| `tools/blender` | Blender + Python | modely hrdinů, příšer, předmětů a kostky jako `.glb` (low-poly ze šestiúhelníků) | [STYL.md](STYL.md) |
| `tools/` | Python, tsx | balanční simulátor, testovací boti přes síť, portréty | [BALANC.md](BALANC.md) |

## Jedna akce od kliknutí po animaci

1. Hráč klikne na zvýrazněné pole. Klient zná jen **povolené akce** (`legal`), které mu poslal server –
   jinou akci UI vůbec nenabídne.
2. Klient pošle zprávu `action` (např. `{ type: "explore", edge: 2 }`).
3. Server zprávu zkontroluje (`parseAction` – tvar), pak `applyAction` ze `shared/` (pravidla).
   Neplatná akce → zpráva `error`, stav se nezmění.
4. Platná akce změní úplný stav hry na serveru. `syncGame` přepíše do Colyseus Schema jen **veřejnou část**
   (bez obsahu balíčků a sáčků) a Colyseus pošle všem jen **rozdíly**.
5. Hned po změně stavu server pošle všem **události** (`events` – pohyb, odkrytí, souboj, zranění…)
   a každému zvlášť jeho nové **povolené akce**.
6. Klient má nový stav dřív než události: deska je hned správně, události jen řídí animace
   (chůze po dlaždicích, vyjetí dlaždice, kostky, čísla nad figurkou, zvuky).

Proč takhle: o všem rozhoduje server, takže podvádění (upravený klient) nic nezmění, a všichni hráči
vidí stejný stav. Pravidla v `shared/` jsou čisté funkce – testují se bez sítě a bez prohlížeče.

## Stav hry

| Kde | Co | Kdo ho vidí |
|---|---|---|
| `GameRoom.game` (server) | úplný stav: pořadí balíčku dlaždic, sáček příšer a pokladů, náhoda | jen server |
| `GameRoom.state` (Colyseus Schema) | lobby (hráči, hrdinové, hostitel, kód), odpočet autopilota, veřejný stav hry | všichni |
| zpráva `legal` | povolené akce | jen hráč, kterého se týkají |
| zpráva `events` | co se právě stalo (pro animace a zvuk) | všichni |
| zpráva `emote` | rychlá reakce | všichni |
| `localStorage` (klient) | přezdívka, lístek pro návrat do hry, zvuk, hlasitost, „Méně animací“ | jen ten prohlížeč |

## Hráči, kteří nejsou u počítače

- **Výpadek spojení:** místo zůstává, hráč se může vrátit do 10 minut (Colyseus `allowReconnection`,
  lístek v `localStorage`). Je-li na tahu, server po 20 s spustí **autopilota** – ten dořeší rozhodnutí
  a ukončí tah. Ostatní vidí odpočet (`autopilotFor`, `autopilotMs`, `autopilotSeq` ve stavu místnosti).
- **Počítačový hráč:** hostitel ho přidá v lobby (`addBot`). Nemá klienta – když je na řadě, server
  každých 0,9 s zavolá `botChoice` ze `shared/` a provede akci stejnou cestou jako u člověka.
  Strategie vybírá vždy jen z `legalActions`, takže nemůže porušit pravidla.

## 3D scéna

```mermaid
flowchart TB
    GameCanvas["GameCanvas<br/>světla, mlha, stíny, kvalita"] --> GameScene
    GameScene --> Board["Board<br/>dlaždice ze stavu, odkrytí"]
    GameScene --> Targets["Targets<br/>klikací pole + ikony"]
    GameScene --> TilePreview["TilePreview<br/>natočení nové dlaždice"]
    GameScene --> CombatDice["CombatDice<br/>3D kostky"]
    GameScene --> CameraRig["CameraRig<br/>sledování, souboj, celá deska"]
    Board --> Tile["Tile<br/>37 sloupků + spory"]
    Board --> Figures["Figures<br/>hrdinové, příšery, předměty"]
```

- **Dlaždice** se staví v kódu ze 37 šestibokých sloupků (`Tile.tsx`) podle typu a natočení,
  **figurky a předměty** jsou `.glb` modely z Blenderu (`Model.tsx`, načítají se líně, sdílí se v cache).
- **Kvalita** (`quality.ts`): na mobilu a slabých zařízeních se vypne záře, zjednoduší stíny a sníží rozlišení;
  `PerformanceMonitor` snižuje rozlišení i za běhu, když hra nestíhá.
- **Rozdělení kódu:** three.js, React a síť jsou ve vlastních souborech (lepší cache),
  ukázky (`?galerie`, `?dlazdice`, `?kostky`, `?konec`) se stahují jen na požádání.

## Testy a nasazení

- **Testy** (Vitest): pravidla včetně stovek náhodných her, server přes skutečné WebSockety,
  multiplayer 2–5 hráčů, počítačoví hráči, čistá logika klienta (rozložení, kamera, klávesy, tipy). Viz [TESTY.md](TESTY.md).
- **CI** (`.github/workflows/ci.yml`): typy + testy + build při každém pushi.
- **Nasazení** (`deploy.yml`): klient jako statické soubory na GitHub Pages, server jako Docker image na Fly.io. Viz [NASAZENI.md](NASAZENI.md).

## Velikost (prosinec 2026)

| Část | Kód | Testy |
|---|---|---|
| `shared/` | ~2 600 řádků | ~1 850 řádků |
| `server/` | ~550 řádků | ~600 řádků |
| `client/` | ~3 600 řádků (+ CSS) | ~280 řádků |
| `tools/blender` | ~1 350 řádků Pythonu | – |
| modely | 21 `.glb` | – |
