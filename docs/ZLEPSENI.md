# 10 oblastí, kde jde hru zlepšit

Brainstorming po dokončení větví 1–7. U každé oblasti: co je špatně nebo chybí, nápad a co se udělalo.

| # | Oblast | Problém | Vylepšení |
|---|---|---|---|
| 1 | **Pohyb figurek** | Při pohybu o víc polí šel hrdina přímou čarou – i přes zdi a prázdno | hrdina jde po dlaždicích, kudy vede chodba (server posílá událost `move` za každý krok, klient jde přes středy dlaždic – `moveVia`) |
| 2 | **Odkrytí dlaždice** | Truhla a příšera se objevily dřív, než dlaždice vyjela ze země; po položení z náhledu se dlaždice odkryla dvakrát | obsah dlaždice čeká na konec animace odkrytí, odkrytí jen jednou |
| 3 | **Rychlost načítání** | Celý klient byl jeden 1,5 MB soubor, galerie a ukázky se stahovaly i hráčům | ukázky se načítají až na požádání, three.js a React ve vlastních souborech (cache) |
| 4 | **Nápověda pro nové hráče** | Kdo nečetl pravidla, neví, co znamenají barevná pole a co je Sporoměr | okno „Jak hrát“ (tlačítko ❔) se stručnými pravidly a tipy v HUD podle situace |
| 5 | **Zpětná vazba** | Zranění, léčení a sláva jsou vidět jen v logu | čísla vyletí nad figurkou: −1 ❤, +3 ❤, ☠, ★+2 |
| 6 | **Hraní s kamarády** | Hráči si nemají jak „říct“ nic během hry (online, ne u jednoho stolu) | rychlé reakce 👍 😱 😂 🔥 💀 – bublina nad hrdinou, server hlídá spam |
| 7 | **Ovládání** | Na desce se dá ztratit, všechno jen myší | tlačítko „Celá deska“ (kamera ukáže všechno), klávesové zkratky (Mezerník = sledovat, E = konec tahu, R = odpočinek, H = celá deska) |
| 8 | **Málo hráčů** | Hra je pro 2–5, sám si ji člověk nezahraje | hostitel přidá do lobby **počítačového hráče** (server-side bot s jednoduchou strategií) |
| 9 | **Odpojení hráče** | Když někdo odpadne, ostatní nevědí, proč se nic neděje | u odpojeného hráče na tahu odpočet „autopilot za 20 s“ |
| 10 | **Přístupnost** | Cíle na desce se liší jen barvou, nejde ztlumit, pohyb kamery může vadit | ikona na každém cíli (👣 🧭 🏹 ✦ ♨), posuvník hlasitosti, volba „méně animací“ |

## Stav

Všech 10 oblastí je hotových.

| # | Co přesně se udělalo | Kde |
|---|---|---|
| 1 | hrdina jde po dlaždicích chodbou | `client/src/scene/board/layout.ts` (`moveVia`) |
| 2 | obsah dlaždice čeká na animaci odkrytí | `Board.tsx` |
| 3 | ukázky se načítají až na požádání, knihovny ve vlastních souborech | `main.tsx`, `vite.config.ts` |
| 4 | okno „Jak hrát“ (❔ / klávesa ?) a tipy v HUD | `ui/Help.tsx`, `ui/tips.ts` |
| 5 | čísla nad figurkou (−1 ❤, +3 ❤, ☠, ★+2) | `Figures.tsx` |
| 6 | rychlé reakce, server hlídá spam (1 za 1,5 s) | `ui/Emotes.tsx`, `GameRoom.ts` |
| 7 | 🗺 Celá deska (kamera přeletí nad celou desku, mlha se odsune), klávesy Mezerník / H / E / R; opravena kamera, která po souboji zůstávala přiblížená | `scene/board/overview.ts`, `ui/keys.ts`, `CameraRig.tsx` |
| 8 | hostitel přidá 🤖 počítačového hráče (1–4); strategie: dořeší rozhodnutí, sbírá poklady, při málo životech odpočívá, prozkoumává | `shared/src/logic/bot.ts`, `GameRoom.ts` (`addBot`) |
| 9 | u odpojeného hráče na tahu odpočet „tah odehraje počítač za N s“ | `GameRoom.ts` (`autopilotFor`), `Hud.tsx` |
| 10 | ikona na každém cíli (👣 🧭 🏹 ✦ ♨), ⚙ nastavení: hlasitost a „Méně animací“ (výchozí podle systému) | `Targets.tsx`, `prefs.ts`, `SoundToggle.tsx` |

## Grafika a souboj (2. kolo)

Zpětná vazba: „vypadá to dost ploše“. Styl (low-poly hexy) zůstal, přidala se hloubka a pohyb.

| Co | Jak | Kde |
|---|---|---|
| Hloubka scény | stíny jdou za kamerou, zadní (rim) světlo, ambientní okluze (GTAO), vinětace; sloupky tmavnou k zemi, podlaha u stěn je tmavší | `Lights.tsx`, `effects/Bloom.tsx`, `columnMaterial.ts` |
| Figurky | hrdina při chůzi poskakuje a naklání se, pod sebou má hex kroužek své barvy | `Figures.tsx` |
| Souboj | hrdina se napřáhne a vyrazí, zásah = záblesk, jiskry, rázová vlna a otřes kamery; výhra – příšera odletí a rozpadne se; prohra – příšera vrátí úder a hrdina odletí; střelba = světelná střela | `combat/choreo.ts` (časová osa, testy), `combat/CombatFx.tsx`, `CameraRig.tsx` |
| Méně animací | volba v ⚙ vypne otřes, výpady i většinu efektů | `prefs.ts` |

## Hra sám proti počítači

V menu **🤖 Hrát sám** + počet soupeřů (1–4). Server založí místnost rovnou s počítačovými hráči a zamkne ji (nikdo další se nepřipojí, lobby neukazuje kód). Hrdinu, kterého má počítač, si člověk může vzít – počítač si vybere jiného. Kód: `GameRoom.ts` (`solo`, `spawnBot`), `net.ts` (`createSolo`), `ui/Lobby.tsx`.

## Těžba, stavby a družina (pravidla 2.1)

Inspirace „jako Karak 2“ – budovy a jednotky, ale pravidla vlastní (viz PRAVIDLA.md, kapitola 15).

| Co | Jak | Kde |
|---|---|---|
| Suroviny | Těžit (1 AB) na háji 🍄 / potoce 💎, zásoba 4, zamořené ne | `logic/camp.ts` (`mine`), `content/camp.ts` |
| Budovy | Tábor (oživení + léčení), Kovárna (+1 útok), Kasárna (cvičení) – každá 1× na hráče | `build`, `scene/board/Camp.tsx` (`BuildingModel`) |
| Družina | Skřet +1, Golem +2 a schytá zásah, max. 2, při pádu uteče | `train`, `armyBonus`, `armyTakesLoss`, `Escort` (cupitají za hrdinou) |
| UI | suroviny, družina a budovy na kartě hrdiny i v řádku hráče, tlačítka akcí s popisem, tipy | `HeroCard.tsx`, `Hud.tsx`, `tips.ts` |
| Bot | těží, staví Tábor → Kasárna → Kovárna, cvičí golema; opraven nekonečný přehazovací cyklus předmětů | `logic/bot.ts` |

## Průzkum jako v Karaku II (pravidla 3.0)

Hra se předtím hrála „vedle“ – dlaždice se pokládaly kamkoli z kupek a příšery jen čekaly. Teď to funguje jako
deskovka Karak II (vlastní téma a jména):

| Co | Jak | Kde |
|---|---|---|
| Jeden balíček rubem nahoru | žádné kupky, nikdo neví, co přijde; Srdce chrámu ve spodní třetině | `logic/board.ts` (`drawTile`), `ui/Deck.tsx` |
| Vykročit do neznáma | modré pole 🧭 za otevřeným průchodem → tah dlaždice → natočit s průchodem zpět (⟲ ⟳, jediné natočení se položí samo) → hrdina vstoupí | `logic/explore.ts`, `board/TilePreview.tsx`, `board/layout.ts` |
| Příšera hned | na každé nové dlaždici kromě Svatyně a Srdce vyskočí příšera a bojuje se okamžitě | `spawnsMonster`, `drawMonster` |
| Hloubka = nebezpečí | strop síly podle vzdálenosti od Brány (5/6/7/8/∞), Doupě +2; sáček 30 žetonů se při vyprázdnění doplní | `monsterCap`, `content/monsters.ts` |
| Útok ≥ síla = výhra | žádné remízy, každá výhra dá kořist (náhodná surovina) – stavby a družina se tak opravdu dají postavit | `logic/combat.ts` |
| Chytřejší boti | jdou k nejbližšímu neprozkoumanému průchodu nebo ke královně, nebojují s nízkou šancí, pálí spory | `logic/bot.ts` (`distances`) |

Simulace 60 her botů: Srdce najdou v ~88 % her, vyhrají ~⅓ (lidé víc), hra trvá ~35 kol.

## Kořist z příšer a hory na dlaždicích (pravidla 3.1)

| Co | Jak | Kde |
|---|---|---|
| Los kořisti | poražená příšera = žeton ze sáčku kořisti (38 ks: houby, krystaly, léčivá šťáva, klíč, poklad, vzácná trofej), síla 8+ = 2 žetony; ukáže se v okně výsledku souboje | `content/loot.ts`, `logic/loot.ts`, `ui/CombatPanel.tsx` |
| Hory a stezky | přírodní dlaždice mají místo zdí skalní hřebeny, mimo stezku štíty se světlou špičkou – kudy vede stezka, tudy se chodí | `scene/tileLayout.ts` (`rock`, `peaks`), `scene/Tile.tsx` |
| Horský průsmyk | nová dlaždice (7×): ostrá zatáčka, zatáčka, odbočka; Doupě i s ostrou zatáčkou → klikatější bludiště | `content/tiles.ts` |

Simulace 60 her botů: vyhrají ~38 %, hra trvá ~26 kol.

## Měkčí grafika (3.2)

Grafika působila tvrdě a unaveně oči (černá prázdnota, velký kontrast, ostré stíny, přepálená záře). Změkčeno:

| Co | Jak | Kde |
|---|---|---|
| Barvy a kontrast | tone mapping Neutral místo ACES, sytost 0,97, černá zvednutá do tmavě zelené, slabší vinětace | `GameCanvas.tsx`, `effects/Bloom.tsx` |
| Světlo | víc rozptýleného světla (hemisféra 0,72), slabší slunce a protisvětlo, měkké okraje stínů (PCF + radius) | `palette.json`, `Lights.tsx` |
| Pozadí | tmavě zelené šero místo černé, mlha dál | `palette.json` |
| Záře | slabší a širší bloom, svítící desky dlaždic 1,5 místo 2,6 | `Bloom.tsx`, `Tile.tsx` |
| Sloupky | menší mezery, světlejší boky, jemnější lem a zapečené stínění, rovnější podlaha | `columnMaterial.ts`, `tileLayout.ts` |
| Hory | nižší štíty, méně „sněhu“ | `tileLayout.ts` |
| Rozhraní | panely jako mléčné sklo (průhledné, rozostřené), kulatější rohy, tlumenější tlačítka | `style.css` |
