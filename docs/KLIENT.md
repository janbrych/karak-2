# Klient (větev 5)

Klient je webová aplikace: **Vite + React + React Three Fiber** (three.js v Reactu). 2D ovládání (menu, lobby,
panely) je obyčejné HTML nad 3D plátnem, scéna je pod ním.

## Struktura

| Soubor | Co dělá |
|---|---|
| `client/src/main.tsx` | vstup; podle adresy ukáže hru, `?galerie` nebo `?dlazdice` |
| `client/src/App.tsx` | připojení k serveru, stav hry, přepíná menu → lobby → hra |
| `client/src/net.ts` | komunikace se serverem (Colyseus), vstupenka pro návrat po obnovení stránky |
| `client/src/ui/` | HTML ovládání (menu, lobby, panel hry) |
| `client/src/scene/` | 3D scéna: plátno, světlo, dlaždice, modely, efekty |

## 3D plátno (krok 5.1)

Všechny 3D obrazovky používají jedno nastavení, `GameCanvas` (`client/src/scene/GameCanvas.tsx`):

| Nastavení | Hodnota | Proč |
|---|---|---|
| Stíny | zapnuté (PCF) | figurky a sloupky vrhají stín, scéna má hloubku |
| Rozlišení | `dpr` 1–2 | ostré na retina displejích, ale ne víc než 2×, aby mobil nezpomalil |
| Barvy | ACES tone mapping | svítící houby a záře nepřepálí do bílé |
| Vyhlazování | MSAA 4× v efektech | s bloomem se kreslí do vlastního bufferu |
| Atmosféra | mlha, nebe/země, slunce ([STYL.md](STYL.md)) | stejná ve hře, galerii i ukázce |
| Efekty | záře + prach, vypnutí `?efekty=0` | krok 4.10 |
| Načítání | `Suspense` | modely `.glb` se dotáhnou, scéna mezitím nespadne |

## Úvodní scéna

Za menu a lobby je místo prázdného pozadí kousek chrámu (`MenuScene.tsx`): **Brána** uprostřed, kolem ní se
postupně odkryje 6 dlaždic (chodba, doupě, svatyně, pokladnice, kořenový průchod, zamořený sál) a na Bráně
stojí hrdinové v klidové animaci. V menu všech 6, v lobby jen ti, které si hráči vybrali. Každý hrdina má
na Bráně stálé místo, takže při výběru nikdo neposkakuje. Kamera se pomalu otáčí kolem.

Během hry je scéna zatím stejná, deska ze skutečného stavu hry přijde v kroku 5.3.

![menu s úvodní scénou](img/5.1-menu.jpg)

## Deska ze stavu hry (krok 5.3)

`scene/board/Board.tsx` kreslí jen to, co poslal server (`PublicGame`):

| Ze stavu | Ve scéně |
|---|---|
| `board[pole]` | procedurální dlaždice (typ, průchody, zamoření) – nově položená se odkryje od pole, odkud hrdina přišel (`turn.cameFrom`) |
| `tile.monster` | model příšery uprostřed dlaždice |
| `queen.pos` | Houbová královna na trůnu |
| `tile.chest` | truhla |
| `tile.items` | předměty na podstavcích u okraje, pomalu se točí |
| `players[].pos` | hrdinové v kruhu kolem středu (sám hrdina stojí uprostřed) |

Rozmístění počítá `board/layout.ts` (čisté funkce, testy v `layout.test.ts`). Server posílá zprávy
`events` a `legal` s volbou `afterNextPatch` – klient tak vždy nejdřív dostane nový stav a teprve potom
události k animaci a nové povolené akce. Panel hry se přesunul do levého sloupce, aby deska byla vidět.

![deska](img/5.3-deska.jpg)

## Kamera (krok 5.2)

`scene/CameraRig.tsx` + `scene/board/focus.ts`:

| Co | Jak |
|---|---|
| Otáčení, zoom | myš (levé tlačítko, kolečko) nebo prsty; zoom 4,5–28, kamera nikdy nejde pod podlahu ani úplně kolmo dolů |
| Posun pohledu | pravé tlačítko / dva prsty |
| Sledování | kamera plynule dojede na **souboj → pokládanou dlaždici → hráče na tahu**; posouvá cíl i kameru stejně, takže úhel a zoom zůstanou, jak si je hráč nastavil |
| Vlastní pohled | když hráč posune pohled sám, sledování se vypne; zapne se na dalším tahu nebo tlačítkem „📷 Sledovat tah“ |
| Panel vlevo | na širokém displeji se střed obrazu posune doprava (`setViewOffset`), aby ohnisko nebylo pod panelem |

![kamera sleduje hráče na tahu](img/5.2-kamera.jpg)

## Figurky a pohyb (krok 5.4)

Figurky (`scene/board/Figures.tsx`) jsou modely z Blenderu (`.glb`) s animacemi z kroku 4.7. Reagují na **změny stavu**,
takže fungují i po obnovení stránky nebo když zpráva s událostmi nedorazí:

| Změna ve stavu | Animace |
|---|---|
| hrdina má nové pole (soused) | dojde tam animací `walk` (2,6 m/s), natočí se po směru, pak `idle` |
| nové pole je daleko (portál, Kořenový skok) | přenesení se zábleskem spor |
| ubyly životy | `hit` |
| přibyl pád (`stats.falls`) | `death`, hrdina chvíli leží, pak se objeví na svatyni |
| z dlaždice zmizela příšera | ucukne a **rozpadne se** (efekt z 4.10) – počká, až dopadnou kostky souboje |
| truhla se otevřela | víko se odklopí, vyletí zlaté úlomky |

Ze zpráv `events` se bere jen útok v souboji (hrdina i příšera hrají `attack`). Hrdinové jsou vykreslení mimo
dlaždice, aby se při přechodu na jiné pole nenačítali znovu.

![Borek došel na sousední sál, kamera ho sleduje](img/5.4-pohyb.jpg)

## Klikání na desku (krok 5.5)

Klient nepočítá pravidla znovu – bere seznam **povolených akcí** (`legal`), který posílá server, a převede ho
na cíle na desce (`clickTargets` v `scene/board/layout.ts`, má vlastní testy). Každé pole, kam se dá něco udělat,
dostane svítící šestiúhelník:

| Barva | Akce |
|---|---|
| zelená | jít na pole |
| modrá | prozkoumat – za průchodem vznikne nová dlaždice |
| červenooranžová | vystřelit na příšeru na sousedním poli (Vesna) |
| fialová | kouzlo na příšeru |
| oranžová | spálit spory |

- Najetí myší ukáže popisek („Jít → Chodba“). Když na jedno pole vede víc akcí, klik otevře malé menu.
- Táhnutí myší (otáčení kamery) není klik – kliky s pohybem nad 6 px se ignorují.
- **Náhled dlaždice** (`TilePreview.tsx`): po průzkumu se nová dlaždice ukáže průhledně na svém místě,
  šipkami ⟲ ⟳ se točí jen do natočení, která pravidla dovolí, a „Položit“ ji pošle serveru.
  Kamenec si navíc vybírá ze dvou karet.

![Náhled nové dlaždice s tlačítky otočit a položit](img/5.5-klikani.jpg)

## Lobby (krok 5.6)

Menu i lobby jsou na širokém displeji **vpravo** a obraz se posune doleva (`ViewShift`), takže Brána s hrdiny
zůstane ve volné ploše. Na mobilu je panel dole a obraz se posune nahoru.

- Na Bráně stojí jen vybraní hrdinové, nad každým **přezdívka hráče**; můj hrdina má zelený šestiúhelník pod nohama.
- Najetí myší (nebo Tab) na kartu hrdiny ho ve scéně **zvýrazní**: vystoupí dopředu a trochu vyroste.
  Volný hrdina se ukáže jako náhled, takže je vidět, jak vypadá, ještě než si ho hráč vybere.
- Kód hry je velký, tlačítko zkopíruje odkaz `?kod=…`, obsazení hrdinové jsou zašedlí s jménem majitele,
  pod výběrem je popis schopnosti, hostitel vidí, proč ještě nejde hru spustit.

![Lobby: panel vpravo, hrdinové na Bráně s přezdívkami, náhled Mirry pod myší](img/5.6-lobby.jpg)

## HUD (krok 5.7)

Levý panel (`ui/Hud.tsx`) ukazuje všechno, co se v tahu mění:

| Část | Co ukazuje |
|---|---|
| horní řádek | kolo, počet dlaždic na desce (+ zbývá v balíčku), životy královny, až se objeví |
| **Sporoměr** | 12 šestiúhelníků, poslední tři červené – při 12 houba pohltí chrám |
| hráči | portrét hrdiny (výřez z náhledu z Blenderu, `tools/portraits.sh`), životy, ★ sláva, ☠ jed, ✶ kletba, odpojení; hráč na tahu je zvýrazněný a má **akční body** jako zelené šestiúhelníčky |
| čí je tah | „Jsi na tahu.“ – a když na mě přijde řada, uprostřed obrazovky blikne **„Tvůj tah!“** |
| log | posledních 12 událostí, každý druh má svou značku a barvu (souboj ⚔, jed ☠, předmět ◆…), dá se sbalit |

## Karta hrdiny a inventář (krok 5.8)

Vpravo dole (`ui/HeroCard.tsx`): portrét, životy, síla, sláva a schopnost mého hrdiny, pod tím **sloty**
2 zbraně, 2 kouzla a klíč (prázdné jsou čárkované), relikvie a počet trofejí.

- Klik na předmět ukáže popis a co s ním teď jde: seslat kouzlo, zahodit.
- „Na zemi“ – předměty na mé dlaždici, které můžu sebrat (při plném slotu „místo …“).
- Lišta akcí: všechno, co se nedělá klikem na desku – odpočinout, otevřít truhlu, spálit spory na mém poli,
  vyléčit spoluhráče (Mirra), hodit kostkami, ukončit tah.
- **Výměna**: s hráčem na stejném poli – vyberu, co dám a co chci, druhý hráč dostane nabídku na své kartě.

Server posílá jen seznam povolených akcí; zahození a výměnu UI skládá samo a server je stejně ověří.

![HUD vlevo, karta hrdiny vpravo dole, cíle průzkumu na desce](img/5.7-hud.jpg)

## Souboj (krok 5.9)

Kostky hází **jen server** (anti-cheat, krok 3.6). Klient dostane čísla v události `combat` a 3D kostky
(`scene/combat/`) jen „dohrají“ hod tak, aby dopadly přesně na ta čísla:

1. `faceUpQuaternion(číslo)` spočítá natočení, při kterém je daná stěna nahoře (stěny modelu: +Y = 1, −Y = 6,
   +X = 2, −X = 5, +Z = 3, −Z = 4), plus náhodné pootočení kolem svislé osy.
2. `dicePose(t)` – pád z výšky se dvěma odrazy; rotace se zpomaluje a v čase `ROLL_TIME` (1,35 s) skončí
   přesně v cílovém natočení.
3. Kamera se na souboj **přiblíží** (`CameraRig closeUp`) a po ~4 s se vrátí na původní vzdálenost.
4. Výsledek („Výhra!“, „Remíza – ústup“, „Prohra“ s hodem, útokem a silou) se ukáže v 1,9 s,
   ve stejnou chvíli, kdy se poražená příšera začne rozpadat (krok 5.4).

Před hodem ukazuje panel souboje hrdinu proti příšeře, `2k6 + bonus` proti síle a **šanci na výhru**
(`winChance` ze `shared/`), tlačítka „Hodit kostkami“ / „Hodit s Ohnivou jiskrou“. Když hod nestačí a hráč má
Přehoz osudu, kostky ukážou padlá čísla a panel nabídne hodit znovu.

Testy: `dice.test.ts` (každé číslo skončí nahoře, hod končí přesně v cílové poloze) a `diceModel.test.ts`,
který čte **skutečný model** `kostka.glb` a po natočení počítá tečky na horní stěně – 1 až 6 sedí.
Ukázka: `?kostky`.

## Konec hry (krok 5.10)

Když server přepne hru do fáze `ended`, přes desku se ukáže `ui/EndScreen.tsx`:

- **výhra** (královna padla): kdo vyhrál a kdo zasadil poslední ránu; zlatý rámeček,
- **prohra** (Sporoměr 12): „Houba pohltila chrám“; fialový rámeček,
- pořadí podle `ranking()` ze `shared/` (sláva → relikvie → životy), u každého rozpis slávy
  (trofeje, truhly, relikvie, královna, spory) a statistiky ⚔ příšery · ⬡ dlaždice · ♨ spory · ✝ pády,
- „Nová hra“ vrátí do menu, „Prohlédnout desku“ panel schová a kamera pomalu krouží nad celým chrámem.

Ukázka bez dohrání hry: `?konec` a `?konec=prohra`.

![Konec hry – výhra](img/5.10-konec.jpg)

## Zvuky a hudba (krok 5.11)

Všechny zvuky se **generují v prohlížeči** (Web Audio API, `client/src/audio/sound.ts`) – hra nestahuje
žádné zvukové soubory, takže nejsou potřeba licence a nic se nenačítá.

| Zvuk | Jak vzniká |
|---|---|
| krok, kámen, kostky | krátké dávky šumu přes pásmový filtr (kostky: zrychlující cvaky + 2 dopady přesně v 1,2 a 1,32 s) |
| odkrytí dlaždice | řada cvaků od hlubokých k vyšším – sloupky vyjíždějí |
| příšera | dva rozladěné pilové tóny + hučení |
| výhra / remíza / prohra, můj tah, fanfára | tóny z moll pentatoniky (nikdy nezní falešně) |
| truhla, kouzlo, oheň, spory | vrznutí, třpyt, šumění ohně, kvílení |
| **hudba** | hluboký dron, který pomalu „dýchá“ (LFO na filtru), vítr ze šumu a občas zvon – nikdy se neopakuje stejně |

- Které zvuky zahrát rozhoduje čistá funkce `soundsFor(events)` (`audio/cues.ts`, testy v `cues.test.ts`):
  následky souboje zazní až po dopadu kostek (1,9 s), každý zvuk max. jednou za dávku, „můj tah“ jen mně.
- Prohlížeč pustí zvuk až po prvním kliknutí – proto se AudioContext vytvoří při první akci uživatele.
- Vlevo dole jsou přepínače 🔊 zvuky a 🎵 hudba, volba se pamatuje.

## Mobil a výkon (krok 5.12)

**Kvalita grafiky** (`scene/quality.ts`, testy v `quality.test.ts`) se zvolí podle zařízení:

| | vysoká (počítač) | nízká (telefon, slabý tablet, `?efekty=0`) |
|---|---|---|
| záře (bloom) | ano | ne |
| stíny | měkké | základní |
| rozlišení | až 2× | až 1,5× |
| částice (spory, prach) | 100 % | 40 % |

Navíc `PerformanceMonitor` sleduje FPS a když klesají, sníží rozlišení (a když se zlepší, zase zvýší).
`?efekty=1` vynutí vysokou kvalitu.

**Dotyk**: jeden prst otáčí kamerou, dva prsty zoom a posun (OrbitControls). Na dotykové obrazovce není
„najetí myší“, proto první ťuknutí na zvýrazněné pole otevře nabídku s popisem akce a teprve ťuknutí
na tlačítko ji provede – omylem se nikam nejde. Tlačítka mají na mobilu výšku aspoň 36 px.

**Rozložení na mobilu**: HUD nahoře přes celou šířku (log sbalený), karta hrdiny dole, panel souboje nad ní,
přepínače zvuku vpravo. Kamera na výšku stojí dál, aby bylo vidět i do stran.

**Načítání**: modely se stahují při prvním spuštění (na mobilu i několik sekund) – uprostřed obrazovky je
točící se šestiúhelník s procenty (`ui/Loading.tsx`).

![Hra na mobilu (375 × 812)](img/5.12-mobil.jpg)
