# Vizuální styl

Low-poly „sekaný“ styl: **všechno je poskládané z šestibokých sloupků a plošin, nic není plně kulaté**.
Ploché stěny, ostré hrany, matné barvy; barvu a světlo do šera dávají houby, svatyně a magie.

Barvy a rozměry jsou na jednom místě – [`client/src/scene/palette.json`](../client/src/scene/palette.json).
Čte ho klient (Three.js) i Blender skripty, takže figurky a dlaždice mají vždy stejné barvy.

![Paleta](img/paleta.svg)

## Pravidla

| | |
|---|---|
| Tvary | šestiboké hranoly, kužely a jehlany se 4–8 stěnami; žádné koule ani hladké válce |
| Stínování | `flatShading` – každá stěna jedna barva, hrany jsou vidět |
| Materiál | matný (roughness ~0,9), bez kovového lesku; textury se nepoužívají – jen barvy |
| Záře | jen magické věci: houby, svatyně, portály, oči příšer, kouzla (emissive) |
| Obrys | žádné černé obrysy – tvar čte stín a barva |

## Světlo a atmosféra

- **Pozadí a mlha:** téměř černozelená `#12160f`, mlha od 14 do 34 jednotek od kamery – vzdálené dlaždice
  mizí ve tmě, deska působí jako ostrov v podzemí.
- **Obloha / zem:** polokulové světlo zelenkavá `#cfe8b0` shora, tmavá `#1d2416` zespodu.
- **„Slunce“:** teplé světlo `#fff1d0` šikmo shora (6, 12, 5), vrhá stíny.
- **Lokální světla:** svatyně modře, kořenové průchody tyrkysově, Srdce chrámu pulzuje fialově.

## Rozměry (jednotka = 1 m v Blenderu)

| Co | Velikost |
|---|---|
| Malý šestiboký sloupek | poloměr 0,5 (mezera 0,04) |
| Velká dlaždice | 37 sloupků (šestiúhelník o 3 kruzích), rozteč dlaždic 3,45 – mezi dlaždicemi je škvíra, aby zdi sousedů nesplývaly |
| Podlaha / zeď | výška podlahy ~0,35, zdi ~0,9 |
| Figurka | výška 1,4, šestiboký podstavec o poloměru 0,42 |

Malé sloupky mají špičku ve směru Z, a proto celá dlaždice vychází jako šestiúhelník s **plochým vrchem** –
přesně jako herní mřížka (`hexToWorld` ve `shared/src/hex.ts`).

## Barvy podle dlaždic

| Dlaždice | Vzhled |
|---|---|
| Brána | teplý pískovec, zlatavá záře |
| Chodba, rozcestí, síň | šedozelený kámen, mech ve spárách |
| Doupě | tmavý kámen, kosti |
| Pokladnice | zlatavé dlaždice |
| Strážnice | šedomodrý kámen |
| Svatyně | bílý kámen, modré světlo |
| Kořenový průchod | hnědé kořeny, tyrkysová záře |
| Zamořený sál | fialovozelená, houby, mlha |
| Srdce chrámu | tmavě fialová, pulzující fialové světlo |

Paletu jako obrázek vygeneruje `python3 tools/palette_svg.py`.

## Blender pipeline (krok 4.2)

Figurky, příšery a rekvizity se **nemodelují ručně** – každý model je krátký Python skript, který ho
postaví z hranatých tvarů. Díky tomu jde celý styl kdykoli přegenerovat (např. změnit barvu v paletě).

```bash
npm run models                 # postaví všechny modely
npm run models -- borek bedla  # jen vybrané
```

| Soubor | Co dělá |
|---|---|
| `tools/blender/lib.py` | stavební kostky: šestiboký hranol `hexa`, hranol / jehlan `prism`, kvádr `box`, klín `wedge`, hranatý kamínek `gem`, podstavec figurky, materiály z palety, export `.glb`, render náhledu |
| `tools/blender/models/*.py` | jeden model = jeden soubor s funkcí `build()` |
| `tools/blender/build.py` | projde modely → `client/public/models/<jméno>.glb` + náhled `docs/img/models/<jméno>.png` |
| `tools/blender/run.mjs` | spustí Blender na pozadí (cesta jde změnit proměnnou `BLENDER`) |
| `tools/models.test.ts` | test: každý `.glb` je platné glTF 2.0, má mesh, je malý a má náhled |

Hotové `.glb` soubory jsou v repozitáři, takže hru jde spustit i bez Blenderu.

![test](img/models/test_hex.png)

## Testovací figurka (krok 4.3)

Borek, mechový rytíř – první figurka pro schválení stylu. Postava je z oddělených částí s klouby
(nohy, trup, hlava, ruce), aby šla v kroku 4.7 rozpohybovat. Ve hře se dá prohlédnout v galerii:
`http://localhost:5173/?galerie`.

| Render z Blenderu | Ve hře (galerie) |
|---|---|
| ![Borek](img/models/borek.png) | ![Borek ve hře](img/4.3-borek-galerie.jpg) |

## Hrdinové (krok 4.4)

Všech šest hrdinů má **stejnou kostru** (`humanoid()` v `tools/blender/lib.py`): podstavec, nohy, tělo, hlava
a ruce jako samostatné části s klouby. Díky tomu všem půjdou stejné animace (krok 4.7). Každý hrdina pak
přidá vlastní oblečení a výbavu podle popisu v [PRAVIDLA.md](PRAVIDLA.md). Svítí jen to, co má svítit
(houba na holi, skla masky, runy, plameny).

| Borek | Mirra | Vesna |
|---|---|---|
| ![Borek](img/models/borek.png) | ![Mirra](img/models/mirra.png) | ![Vesna](img/models/vesna.png) |
| mechový rytíř, šestiboký štít, meč | bylinkářka, kápě z listů, košík, hůl s houbou | lovkyně, maska s tyrkysovými skly, foukačka |

| Kamenec | Žár | Šedka |
|---|---|---|
| ![Kamenec](img/models/kamenec.png) | ![Žár](img/models/zar.png) | ![Šedka](img/models/sedka.png) |
| strážce, kamenná maska, kopí s runami | mnich, holá hlava, ruce v plamenech | lupička, kapuce, šála, dvě dýky, paklíče |

## Příšery a královna (krok 4.5)

Příšery mají vlastní tvary (houba na nožkách, shluk krystalů, článkovaný had, pavoučí nohy), ale stejná
pravidla: hrany, žádné koule, svítí jen oči a póry. Části s klouby (`body`, `head`, `leg_*`, `seg_*`, `lid`)
jsou připravené pro animace. Truhla mimika je stejná funkce `chest()` jako obyčejná truhla v kroku 4.6.

| Plíživá bedla | Sporový obláček | Kořenový had | Plesnivý kostlivec |
|---|---|---|---|
| ![bedla](img/models/bedla.png) | ![obláček](img/models/oblacek.png) | ![had](img/models/had.png) | ![kostlivec](img/models/kostlivec.png) |

| Lišejníkový mimik | Muchomůrkový obr | Sporová matka | Houbová královna |
|---|---|---|---|
| ![mimik](img/models/mimik.png) | ![obr](img/models/obr.png) | ![matka](img/models/matka.png) | ![královna](img/models/queen.png) |

## Rekvizity (krok 4.6)

| Truhla | Klíč | Kostka | Kořenový průchod | Oltář svatyně |
|---|---|---|---|---|
| ![truhla](img/models/truhla.png) | ![klíč](img/models/klic.png) | ![kostka](img/models/kostka.png) | ![oblouk](img/models/oblouk.png) | ![oltář](img/models/oltar.png) |

- **Truhla** má víko jako samostatnou část `lid` s pantem vzadu, uvnitř leží zlaté úlomky (otevření = animace).
- **Kostka**: stěny jsou pevně dané (glTF `+Y`=1, `−Y`=6, `+X`=2, `−X`=5, `+Z`=3, `−Z`=4, protilehlé dají 7), takže
  klient kostku po hodu serveru natočí správným číslem nahoru.
- Hra nemá dveře. Místo nich jsou na dlaždicích **oblouk kořenového průchodu** (portál) a **oltář svatyně**.
- **Předměty na zemi** jsou v jednom souboru `items.glb`, každý předmět je uzel `item_<id>`. Barva proužku na
  podstavci říká typ: zbraň bílá, kouzlo modrá, relikvie zlatá.

![předměty](img/models/items.png)

Test `tools/models.test.ts` hlídá, že **každý hrdina, příšera i předmět z pravidel má svůj model**.

## Animace (krok 4.7)

Figurky nemají kostru s vahami (skinning). Jsou z **tuhých částí s klouby**, takže animace jen otáčí a posouvá
části kolem jejich kloubů. Pro low-poly styl to stačí, soubory zůstanou malé a stejné animace sedí na všechny
hrdiny i příšery. Klipy generuje `animate()` v `tools/blender/lib.py` podle jmen částí:

| Klip | Délka | Hrdinové | Příšery |
|---|---|---|---|
| `idle` ↻ | 1,6 s | dýchání, pohyb hlavy a rukou | pohupování, had se vlní, mimik pootvírá víko |
| `walk` ↻ | 0,67 s | střídání nohou a rukou | poskok (bedla, obláček, mimik…), pavoučí nohy kmitají, had se vlní |
| `attack` | 0,8 s | nápřah a úder pravou rukou | výpad a kousnutí, mimik sklapne víko |
| `hit` | 0,5 s | ucuknutí dozadu | ucuknutí, smrštění |
| `death` | 1,2 s | pád na záda (zůstane ležet) | sesunutí a zmenšení (rozpad dodělá efekt v 4.10) |
| `open` | 0,7 s | – | jen truhla: víko se odklopí a dopruží |

V Blenderu je každý klip NLA stopa se stejným jménem na všech částech. Exportér je spojí do jedné
glTF animace. Ve hře klip přehraje `<Model animation="attack" />` (three.js `AnimationMixer`). Galerie
(`?galerie`) má tlačítka pro všechny klipy. Test kontroluje, že každá figurka má všech pět klipů.

![útok kostlivce v galerii](img/4.7-kostlivec-utok.jpg)

## Procedurální dlaždice (krok 4.8)

Dlaždice nejsou modely z Blenderu, staví je kód podle stavu hry (`client/src/scene/tileLayout.ts` → `Tile.tsx`):

| Část dlaždice | Jak vznikne |
|---|---|
| **Podlaha** (kruhy 0–2) | sloupky ve výšce 0,35 s malým náhodným rozdílem; střed je vždy přesně 0,35 (stojí tam figurka) |
| **Zeď** | 2 okrajové sloupky na každé **zavřené** hraně, výška 0,9 |
| **Průchod** | 2 okrajové sloupky na každé **otevřené** hraně zůstanou v úrovni podlahy, cesta je světlejší |
| **Pilíře** | 6 rohů je vždy vyšších (u Srdce chrámu 1,5× vyšší) |
| **Kamení** | u úzkých dlaždic (chodba, rozcestí, doupě, strážnice, pokladnice, průchod) leží mimo cestu ze středu k průchodům nízké kamenné bloky |
| **Barvy** | podle typu z `palette.json`; doupě má kosti, pokladnice zlato, zamořený sál zelené skvrny |
| **Záře** | svítící šestiúhelník uprostřed (Brána, Svatyně, Kořenový průchod, Zamořený sál, Srdce) |
| **Zamoření** | barva se posune do fialova a vyrostou svítící houbičky |
| **Rekvizita** | Svatyně má oltář, Kořenový průchod oblouk natočený podél cesty |

Nerovnosti počítá deterministický šum z klíče pole, takže stejná dlaždice vypadá u všech hráčů stejně a po
obnovení stránky se nezmění. Celá dlaždice je **jeden `InstancedMesh`** (37 sloupků = 1 draw call), i deska
s 56 dlaždicemi se tak vykreslí rychle i na mobilu. Testy (`tileLayout.test.ts`) hlídají, že každá hrana má
přesně 2 okrajové sloupky ve správném směru a že otevřená hrana je průchod a zavřená zeď.

Ukázka všech 11 typů: `http://localhost:5173/?dlazdice`

![dlaždice](img/4.8-dlazdice.jpg)

## Odkrytí dlaždice (krok 4.9)

Když hrdina prozkoumá nové pole, dlaždice se **vyskládá ze sloupků**: každý sloupek vyjede zespodu
s lehkým přestřelem (easeOutBack) a usadí se. Začíná se u hrany, ze které hrdina přišel, a vlna jde
k protější straně, takže to vypadá, jako by se chodba otevírala před ním. Celé odkrytí trvá asi 1 s,
oltář, oblouk, záře a houbičky se ukážou až na konci.

| Co | Hodnota |
|---|---|
| Vyjetí jednoho sloupku | 0,42 s (`RISE_TIME`) |
| Rozestup první → poslední sloupek | 0,55 s (`STAGGER`), 15 % náhoda |
| Směr | od hrany příchodu (`reveal.from`), bez směru od středu ven |

Polohu sloupku v čase počítá čistá funkce `revealPose()`. Testy hlídají, že animace končí **přesně** v cílové
poloze a že sloupky u hrany příchodu vyjedou dřív než na protější straně. V ukázce `?dlazdice` je tlačítko
„Odkrýt znovu“.

![odkrytí Brány – severní řady už stojí, jižní vyjíždějí](img/4.9-odkryti.jpg)

## Efekty (krok 4.10)

| Efekt | Jak | Kde |
|---|---|---|
| **Záře (bloom)** | `EffectComposer` + `UnrealBloomPass` z three.js, HDR buffer, práh 1,05 → září jen svítící materiály | houby, oči příšer, runy, oltář, plameny |
| **Spory** | částice tvaru šestiúhelníku (nic kulatého), stoupají a vlní se, aditivní barva | nad zamořenými dlaždicemi |
| **Prach** | řídké světlé částice ve vzduchu nad celou deskou | celá scéna |
| **Mlha** | mlha scény (tmavě zelená, 14–34 m) + **přízemní mlha** ze tří průsvitných šestiúhelníků, které se pomalu otáčejí proti sobě | zamořené dlaždice, Srdce chrámu |
| **Rozpad příšery** | shader vykousává model po malých kostičkách (blokový šum) shora dolů, okraj svítí fialově, k tomu výbuch spor; 1,3 s | `<Model dissolve />` – poražená příšera |

Efekty jdou vypnout parametrem `?efekty=0` (pro slabá zařízení, ladí se v kroku 5.12). Dlouhý snímek
(např. kompilace shaderu na začátku rozpadu) efekt nepřeskočí, krok času je omezený na 1/20 s.

| Dlaždice s efekty | Rozpad obra |
|---|---|
| ![efekty](img/4.10-efekty.jpg) | ![rozpad](img/4.10-rozpad.jpg) |

Vyzkoušet: `?dlazdice` (spory, mlha, záře) a `?galerie` → příšera → tlačítko **rozpad**.
