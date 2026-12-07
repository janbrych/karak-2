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

| # | Stav |
|---|---|
| 1–5 | hotovo |
| 6 | server hotový a otestovaný; lišta a bublina v klientu napsané, bublina v prohlížeči zatím neověřená |
| 7–10 | zatím neudělané |
