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
| Velká dlaždice | 37 sloupků (šestiúhelník o 3 kruzích), rozteč dlaždic 3,3 – mezi dlaždicemi je úzká škvíra |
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
