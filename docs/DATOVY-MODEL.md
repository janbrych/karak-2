# Datový model (krok 2.2)

Celý model je v [`shared/src/`](../shared/src) a sdílí ho klient i server.

| Soubor | Obsah |
|---|---|
| [`hex.ts`](../shared/src/hex.ts) | Hexagonová mřížka – axiální souřadnice, sousedé, hrany 0–5, průchody jako bitová maska, otáčení |
| [`config.ts`](../shared/src/config.ts) | Všechna čísla pravidel (AB, Sporoměr, královna, ceny akcí, velikost balíčku) |
| [`content/`](../shared/src/content) | Hrdinové, příšery, předměty, dlaždice – přesně podle [PRAVIDLA.md](PRAVIDLA.md) |
| [`types.ts`](../shared/src/types.ts) | Stav hry: hráči, deska, tah, královna, log událostí |
| [`rng.ts`](../shared/src/rng.ts) | Seedovaný generátor náhody – hody jsou opakovatelné, určuje je jen server |

Stav hry je **čistý JSON** – herní logika (kroky 2.3–2.10) budou funkce `(stav, akce) → nový stav`.

```mermaid
classDiagram
  class GameState {
    phase: lobby|playing|ended
    round
    order: PlayerId[]
    spore: 0–12
    result
    log: GameEvent[]
  }
  class PlayerState {
    hero
    pos: HexKey
    hp / maxHp
    poison, curse, stunned
    weapons[2], spells[2], hasKey
    relics, trophies
    fame, stats
  }
  class TileState {
    def: TileDefId
    openings: maska průchodů
    monster
    chest, items[]
    infected
  }
  class TurnState {
    player
    ab
    explored
    cameFrom
    pending: rozhodnutí hráče
  }
  class QueenState {
    hp
    pos
  }
  class Skryte["skryté před klienty"] {
    deck: TileCard[]
    monsterBag
    treasureBag
    rng
  }
  GameState "1" --> "2..5" PlayerState : players
  GameState "1" --> "*" TileState : board[q,r]
  GameState --> TurnState : turn
  GameState --> QueenState : queen
  GameState --> Skryte
```

## Hexagonová mřížka
- Velké dlaždice mají **plochý vrch**, souřadnice `q, r` (axiální), klíč `"q,r"`.
- Hrany `0–5` po směru hodin, `0` = nahoře (v pravidlech 1–6).
- Průchody jsou 6bitová maska – otočení dlaždice = bitová rotace.
- Mezi dlaždicemi se projde, jen když mají průchod obě protilehlé hrany.

## Testy
[`model.test.ts`](../shared/src/model.test.ts) kontroluje, že obsah odpovídá pravidlům
(18 příšer, 31 pokladů, 55 dlaždic…), že hex matematika sedí a že náhoda je deterministická.
