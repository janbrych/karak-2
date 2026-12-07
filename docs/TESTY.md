# Testy pravidel

Všechna pravidla hry jsou v kódu ve složce `shared/` jako **čisté funkce**: dostanou stav hry a akci hráče
a vrátí nový stav, nebo chybu „tohle podle pravidel nejde“. Díky tomu se dají testovat bez serveru, bez
grafiky a bez prohlížeče. Stejný kód pak použije server (rozhoduje o všem) i klient (ukazuje, co hráč smí).

Testy píšu ve [Vitestu](https://vitest.dev). Spuštění:

```bash
npm test            # všechny testy
npm run coverage    # testy + měření, kolik kódu testy projdou (HTML report ve složce coverage/)
```

## Výsledek

| | |
|---|---|
| Počet testů | **263**, všechny prochází (pravidla + server + modely + klient) |
| Pokrytí řádků | **99,1 %** |
| Pokrytí funkcí | **100 %** |
| Pokrytí větví (`if`/`else`) | **88,7 %** |
| Odehraných náhodných her v testu | **200** (2–5 hráčů), všechny skončí bez chyby |

Pokrytí = kolik procent kódu se během testů aspoň jednou spustilo. Zbylé větve jsou hlavně obranné kontroly
(„kdyby přišel nesmysl“), které běžná hra nevyvolá.

## Co testy kontrolují

| Soubor | Testů | Pravidla (viz [PRAVIDLA.md](PRAVIDLA.md)) |
|---|---:|---|
| `model.test.ts` | 15 | Šestiúhelníková mřížka (sousedé, otáčení dlaždic), náhoda se seedem, počty hrdinů / příšer / předmětů / dlaždic přesně podle pravidel |
| `board.test.ts` | 18 | Balíček podle počtu hráčů, Srdce chrámu ve spodní třetině, chodby se napojí jen otevřenou stranou, symboly na dlaždici (příšera, truhla, svatyně, portál) |
| `movement.test.ts` | 12 | Pohyb za akční body, průchod jen otevřenými stranami, portály, příšera zastaví pohyb (Šedka projde), kletba kořenů zdražuje chůzi |
| `explore.test.ts` | 12 | Průzkum nové dlaždice, natočení hráčem, Kamenec vybírá ze dvou, prorážení zdi, prázdný balíček |
| `combat.test.ts` | 25 | Souboj 2k6 + zbraně proti síle příšery, dvojitá 6 vždy vyhraje, dvojitá 1 vždy prohraje, remíza = ústup, efekty příšer (jed, kletby), Vesnina foukačka, Houbová královna a její slábnutí |
| `inventory.test.ts` | 20 | Sebrat / vyměnit / zahodit, plné sloty, klíč a truhly, Šedčin paklíč, kouzla mimo souboj, výměna mezi hráči |
| `abilities.test.ts` | 14 | Schopnosti všech 6 hrdinů, pálení spor (Žár levněji a i vedle sebe), sláva za pálení max. 1× za tah |
| `health.test.ts` | 14 | Zranění, léčení, jed na začátku tahu, 4. jed = kletba, pád na 0 životů a návrat do bezpečí, odpočinek (svatyně léčí víc) |
| `turns.test.ts` | 15 | Start hry, střídání tahů, omráčení, jed na konci tahu, konec kola: růst houby, Sporoměr, prohra na 12, **200 náhodných her** |
| `actions.test.ts` | 10 | Jednotný vstup pro server: cizí hráč nesmí hrát za jiného, neznámá akce se odmítne, výměna se při přijetí znovu ověří, **stejný seed = stejná hra** |
| `index.test.ts` | 1 | Balíček `shared` se dá načíst |

## Jak testuju

**1. Ruční situace.** Postavím malou desku přesně tak, jak potřebuju (např. hrdina vedle hada se 2 zbraněmi),
nastavím kostky na konkrétní čísla a ověřím výsledek. Pomůcky jsou v `shared/src/test/fixtures.ts`:

```ts
const s = playing(["vesna", "borek"]);       // rozehraná hra, na tahu je Vesna
put(s, K(0, -1), "doupe", [3], { monster: "had" });  // dlaždice s hadem nad startem
forceRolls(s, [6, 6]);                         // příští hod kostkami bude 6 a 6
```

**2. Náhodní hráči (fuzz test).** Program odehraje 200 celých her tak, že v každém okamžiku vybere náhodnou
akci ze seznamu povolených (`legalActions`). Kontroluje se, že:

- každá akce, kterou hra nabídne, opravdu projde,
- po každém kroku platí „nemožné stavy se nestanou“: životy 1 až maximum, max. 2 zbraně a 2 kouzla,
  max. 3 jedy, Sporoměr 0–12, každý hráč stojí na existující dlaždici,
- každá hra skončí (výhrou nebo prohrou) a vyhraje hráč s nejvíc slávou.

Tenhle test hned našel chybu: hra nabízela sebrat klíč i hráči, který už klíč měl.

**3. Determinismus.** Hra se stejným seedem a stejnými tahy musí skončit úplně stejně. Díky tomu jde každou
chybu zopakovat a server může kostky házet sám (hráč je nemůže ovlivnit).

## Testy serveru a multiplayeru (větev 3)

Testy ve složce `server/src/` spouští **skutečný server** a připojují se k němu stejnou knihovnou
jako hra v prohlížeči (`@colyseus/testing`).

| Soubor | Co hlídá |
|---|---|
| `server.test.ts` | `/health`, verze klienta, lobby (kód, hostitel, přezdívky, plná místnost), výběr hrdinů, start, akce přes zprávy, odpojení a návrat, autopilot |
| `sync.test.ts` | stav ve Schema = veřejný pohled po každé akci celé hry, přenos kodér → dekodér, žádná tajná data |
| `multiplayer.test.ts` | **celé hry se 3, 4 a 5 hráči přes síť** (každý hráč = vlastní klient): žádná chyba, hra skončí, všichni klienti mají na konci stejný stav jako server |

### Ruční test ve více oknech (krok 3.8)

Dvě okna prohlížeče (Jan a Ema) + dva testovací boti (`npx tsx tools/bots.ts KOD 2`), celkem 4 hráči:

- lobby: všichni vidí všechny, obsazení hrdinové jsou zašedlí, hostitel spustí hru,
- hra: tah Jana se okamžitě ukáže Emě i botům, po „Ukončit tah“ je na řadě další hráč,
- obnovení stránky uprostřed hry vrátí hráče na jeho místo.

| Lobby se 4 hráči | Rozehraná hra (pohled Emy) |
|---|---|
| ![lobby](img/3.8-lobby-4-hraci.jpg) | ![hra](img/3.8-hra-4-hraci.jpg) |

## Testy grafiky (větev 4)

| Soubor | Co hlídá |
|---|---|
| `tools/models.test.ts` | každý `.glb` je platné glTF 2.0, menší než 400 kB, má náhled; **každý hrdina, příšera i předmět z pravidel má model**; figurky mají animace idle / walk / attack / hit / death, truhla `open` |
| `tools/diceModel.test.ts` | kostka z Blenderu: po natočení z kódu je nahoře přesně tolik teček, kolik hodil server |
| `client/src/scene/tileLayout.test.ts` | dlaždice: 37 sloupků, na každé hraně 2 okrajové ve správném směru, otevřená hrana = průchod, zavřená = zeď, stejné pole = stejný vzhled; odkrytí končí přesně v cílové poloze a jde od hrany příchodu |

## Testy klienta (větev 5)

| Soubor | Co hlídá |
|---|---|
| `scene/board/layout.test.ts` | rozmístění figurek a předmětů, cíle kliknutí z povolených akcí, cesta po dlaždicích |
| `scene/combat/dice.test.ts` | 3D kostky skončí na čísle od serveru |
| `scene/quality.test.ts` | volba kvality grafiky podle zařízení |
| `audio/cues.test.ts` | které zvuky zahrát k událostem a kdy |
| `ui/tips.test.ts` | tipy pro hráče podle situace |

## Testování hry (větev 6)

| Krok | Jak | Výsledek |
|---|---|---|
| 6.1 všechny testy | `npm test` + `npm run coverage`, na GitHubu po každém pushi (CI) | všechny zelené; jeden síťový test byl pod zátěží nestabilní (pevné čekání 200 ms na poslední změnu stavu) – opraveno čekáním, dokud se stav nesrovná |
| 6.2 celá hra 2–5 hráčů | `multiplayer.test.ts`: celé hry pro **2, 3, 4 i 5** hráčů přes síť; navíc v prohlížeči: já + 2 boti, okno v prohlížeči hrálo samo (`window.__autoplay` ve vývojové verzi) | hra doběhla do konce (69 kol, prohra na Sporoměru), obrazovka konce hry, **žádná chyba v konzoli** |
| 6.3 odpojení a návrat | obnovení stránky uprostřed hry (vrátí na místo), testy serveru `onDrop` / `onReconnect` / autopilot | funguje |
| 6.4 výkon | automatická kvalita (krok 5.12), `PerformanceMonitor`, rozdělení kódu, 3D modely do 400 kB | na skutečném slabém notebooku a mobilu ověří Jan |
| 6.5 hra s kamarády | – | čeká na Jana a kamarády |

![Konec celé hry v prohlížeči (6.2)](img/6.2-cela-hra.jpg)

## Balanc

Testy hlídají, že pravidla **fungují**. Jestli jsou **zábavná a vyvážená**, zkoumá zvlášť simulátor
v Pythonu (`tools/balance_sim.py`) s chytřejšími boty – výsledky jsou v [BALANC.md](BALANC.md).
