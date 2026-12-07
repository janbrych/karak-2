# Online server

Hra běží na serveru [Colyseus](https://colyseus.io) (Node.js). Server je **autoritativní**:
o všem rozhoduje on, klienti (prohlížeče hráčů) jen posílají, co chtějí udělat, a kreslí stav,
který jim server pošle.

```mermaid
sequenceDiagram
    participant A as Prohlížeč (hráč na tahu)
    participant S as Server (GameRoom)
    participant B as Prohlížeče ostatních
    A->>S: action { type: "explore", edge: 0 }
    S->>S: parseAction – má zpráva správný tvar?
    S->>S: applyAction – je to podle pravidel? (shared/)
    S-->>A: error "Teď nejsi na tahu." (když ne)
    S->>S: syncGame – změny do Schema
    S-->>A: změny stavu (jen rozdíly)
    S-->>B: změny stavu (jen rozdíly)
    S-->>A: events (pro animace) + legal (co smíš dál)
    S-->>B: events
```

## Místnost a lobby

| Co | Jak |
|---|---|
| Založení hry | `client.create("game")` – zakladatel je **hostitel** |
| Kód místnosti | 4 znaky bez záměnných (0/O, 1/I/L), např. `K7QX`; je to přímo `roomId` |
| Připojení | `client.joinById(kód)`, nebo odkaz `?kod=K7QX` |
| Soukromí | místnost je soukromá – náhodně se do ní nedá spadnout |
| Přezdívky | oříznuté, max. 20 znaků, duplicitní dostane číslo („Jan 2“) |
| Verze | klient posílá `PROTOCOL_VERSION`; starý klient se nepřipojí |
| Výběr hrdiny | zpráva `pickHero`, každý hrdina jen jednou |
| Start | zpráva `start`, jen hostitel, 2–5 hráčů, všichni s hrdinou; pak se místnost zamkne |
| Kontrola | `GET /health` vrátí stav serveru (počet místností a hráčů) |

## Synchronizace stavu

Pravidla (`shared/`) pracují s obyčejným JSON objektem `GameState`. Server ho po každé akci
zrcadlí do Colyseus **Schema** (`server/src/sync.ts`). Schema posílá klientům jen změněná pole –
když se pohne figurka, přenese se jen nová pozice.

Klient nikdy nedostane **tajné části** stavu (`shared/src/view.ts`, `publicView`):

- pořadí balíčku dlaždic (jen počet zbývajících),
- sáček příšer a sáček pokladů (jen počty),
- stav generátoru náhody.

Testy ověřují, že po každé akci celé hry má klient přesně stejný veřejný stav jako server.

## Akce a jejich kontrola

Všechny herní akce chodí jako jedna zpráva `action`. Server je kontroluje ve dvou krocích:

1. **Tvar zprávy** (`shared/src/protocol.ts`, `parseAction`) – známý typ akce, čísla v rozsahu,
   existující předměty. Nadbytečná pole (např. podvržený hod `dice: [6, 6]`) se zahodí.
2. **Pravidla** (`applyAction`) – je hráč na tahu? má dost akčních bodů? vede tam chodba?

Když akce neprojde, dostane jen ten hráč zprávu `error` a stav se nezmění. Po úspěchu server
pošle všem `events` (pro animace a log) a každému hráči zvlášť `legal` – seznam akcí, které teď smí.
Proti zahlcení má místnost limit 30 zpráv za sekundu.

## Kostky a losování (anti-cheat)

- Klient **nikdy nehází** – zpráva „hodit kostkami“ nemá žádné číslo, hod udělá server.
- Míchání balíčku, losování příšer a pokladů i kostky dělá jen server.
- Ve skutečné hře server používá **kryptograficky bezpečnou náhodu** (`crypto.getRandomValues`).
  Obyčejný generátor s 32bitovým seedem by šel z pár viděných hodů zpětně dopočítat a pak předpovídat
  další hody. Testy a simulace naopak používají seed, aby šly chyby zopakovat.

## Odpojení a návrat

| Situace | Co se stane |
|---|---|
| Výpadek wifi | Klient se sám zkouší znovu připojit, nahoře svítí „Spojení spadlo – obnovuji…“ |
| Obnovení stránky | Klient má v `sessionStorage` „vstupenku“ (reconnection token) a vrátí se na své místo |
| Jak dlouho čekáme | v lobby 30 s, v rozehrané hře 10 minut (`allowReconnection`) |
| Po návratu | stav dorazí celý, hráč dostane znovu své povolené akce, hostitel zůstává hostitelem |
| Odpojený hráč je na tahu | po 20 s za něj **autopilot** dokončí rozhodnutí (hod, natočení…) a ukončí tah, aby ostatní nečekali |
| Hráč hru opustí tlačítkem | figurka zůstane ve hře jako „odpojen“, tahy za něj hraje autopilot |

Server rozlišuje `onDrop` (spojení spadlo, místo se drží), `onReconnect` (hráč je zpět) a `onLeave` (odešel nadobro).

## Testovací boti

```bash
npx tsx tools/bots.ts KOD 2
```

Připojí 2 boty do hry s daným kódem. Vyberou si volné hrdiny a hrají náhodné povolené tahy.
