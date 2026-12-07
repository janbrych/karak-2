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
| Stíny | zapnuté, měkké (PCF soft) | figurky a sloupky vrhají stín, scéna má hloubku |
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
