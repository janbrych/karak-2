# Pravidla – Sežeru haze jako jerky

> **Verze 3.0.** Kompletní pravidla, odpovídají hodnotám v kódu (`shared/src/config.ts`) a hře v prohlížeči.
> Proti 2.1: **průzkum jako v Karaku II** – jeden balíček dlaždic rubem nahoru, hrdina vykročí do neznáma,
> vytáhne náhodnou dlaždici, položí ji navazující na svou a **hned na ni vstoupí**; na skoro každé nové dlaždici
> **okamžitě vyleze příšera a bojuje se** (kap. [10.2](#102-pokládání-při-průzkumu)). Útok **≥** síla = výhra,
> každá poražená příšera dá **kořist losovanou ze sáčku** (kap. [6.3](#63-výsledek)), síla příšer roste se vzdáleností od Brány
> (kap. [8](#8-příšery-a-královna)) a dlaždice mají **hory a stezky** – přes skály se nejde (kap. [10.1](#101-tvar-a-napojení)).
> Odkazy _(krok X.Y)_ ukazují na kroky v [ROADMAP.md](../ROADMAP.md), které z pravidel vycházejí.

## Obsah
1. [Přehled](#1-přehled) · 2. [Cíl a konec hry](#2-cíl-a-konec-hry) · 3. [Příprava](#3-příprava) ·
4. [Průběh tahu](#4-průběh-tahu) · 5. [Konec kola](#5-konec-kola--houba-roste) · 6. [Souboj](#6-souboj) ·
7. [Hrdinové](#7-hrdinové) · 8. [Příšery a královna](#8-příšery-a-královna) · 9. [Předměty](#9-předměty) ·
10. [Dlaždice](#10-dlaždice) · 11. [Zranění, léčení, kletby, smrt](#11-zranění-léčení-kletby-smrt) ·
12. [Tahák](#12-tahák) · 13. [Slovníček](#13-slovníček) · 14. [Hraní online](#14-hraní-online) ·
15. [Těžba, stavby a družina](#15-těžba-stavby-a-družina)

## 1. Přehled
- **Hráči:** 2–5, online, každý ovládá jednoho hrdinu
- **Délka:** 40–60 minut
- **Typ:** soutěživý průzkum dungeonu se společnou hrozbou – hráči si konkurují o poklady,
  ale pokud nechají houbu přerůst, **prohrají všichni**

## 2. Cíl a konec hry

### 2.1 Jak hra končí
Hra končí **okamžitě** (zbytek kola se nedohrává), když nastane jedna z událostí:

| Událost | Výsledek |
|---|---|
| **Houbová královna přijde o poslední život** | Vyhrává hráč s **nejvíc slávy** |
| **Sporoměr dosáhne 12** (kdykoli během kola) | Mycelium ovládlo chrám – **prohrávají všichni** |

Balíček dlaždic nemůže dojít dřív než královna – Srdce chrámu je v něm vždy.

### 2.2 Body slávy
| Zdroj | Sláva |
|---|---|
| Poražená příšera (trofej) | 1–4 podle příšery _(viz 8)_ |
| Otevřená truhla | +1 |
| Relikvie | 2–5 podle relikvie _(viz 9.3)_ |
| Zásah královny | +2 za každý |
| **Poslední úder** královně | +5 |
| **Spálení spor** (akcí, kouzlem nebo sekerou) | +1, **max. 1× za tah** |

Sláva za spálení spor odměňuje hráče, kteří chrání všechny před prohrou.

### 2.3 Remíza
Při shodě slávy rozhoduje postupně:
1. víc relikvií,
2. víc zbývajících životů,
3. jinak **sdílené vítězství**.

### 2.4 Konec při prohře
Při prohře nikdo nevyhrává. Na obrazovce konce hry se přesto ukáže pořadí slávy
s titulem **„Poslední, kdo ještě dýchal“** pro hráče s nejvíc slávou.

### 2.5 Obrazovka konce hry (podklad pro UI, krok 5.10)
- Pořadí hráčů a rozpis slávy po zdrojích (trofeje, truhly, relikvie, královna, spory)
- Statistiky: poražené příšery, prozkoumané dlaždice, pády, spálené spory
- Tlačítka **Hrát znovu** (stejná místnost) a **Do lobby**

## 3. Příprava
1. Každý hráč si vybere hrdinu _(viz 7)_ a dostane jeho kartu, plné životy a prázdný inventář
   (Mirra navíc kouzlo Léčivý pyl).
2. Na střed se položí startovní dlaždice **Brána chrámu**, všechny figurky stojí na ní.
3. Balíček dlaždic se upraví podle počtu hráčů (viz 10.4) a zamíchá, dlaždice **Srdce chrámu** (doupě královny) se vmíchá
   do **spodní třetiny** a pak se dlaždice rozdělí do **tří kupek** podle typu _(viz 10.2)_.
4. Sporoměr se nastaví na **0**.
5. Začínající hráč se vylosuje, hraje se po směru (pořadí připojení v lobby).

## 4. Průběh tahu
Tah hráče má 3 fáze:

### 4.1 Začátek tahu
- Má-li hrdina **jed**, server hodí k6: na 1–2 ztrácí 1 život _(viz 11.2)_.
- Platí kletby, které hrdina nese _(viz 11.3)_.
- Pokud je hrdina **omráčený**, tah končí a omráčení zmizí.

### 4.2 Akce – hráč má **3 akční body (AB)** _(ve hře 2 hráčů **4 AB**)_
| Akce | Cena | Popis |
|---|---|---|
| **Pohyb** | 1 AB | Posun na sousední propojenou dlaždici |
| **Průzkum** | 1 AB | Vykročíš otevřeným průchodem do neznáma: vytáhneš vrchní dlaždici z balíčku, položíš ji tam a **vstoupíš na ni** – většinou na tebe hned vyskočí příšera _(viz 10.2)_ |
| **Souboj** | – | Povinný, když vstoupíš na dlaždici s příšerou. Po souboji tah končí _(viz 6)_ |
| **Otevřít truhlu** | 1 AB | Potřebuješ klíč _(viz 9.2)_ |
| **Kořenový průchod** | 1 AB | Z kořenového průchodu na jiný objevený kořenový průchod |
| **Použít kouzlo** | 0 AB | Kdykoli ve svém tahu, bojová kouzla během souboje _(viz 9.3)_ |
| **Výměna předmětů** | 1 AB | S hráčem na stejné dlaždici, pokud oba souhlasí |
| **Odpočinek** | 2 AB | Na svatyni: vyléčíš 2 životy, odstraníš všechen jed a kletbu; jinde: 1 život a 1 jed |
| **Spálit spory** | 2 AB | Odstraní zamoření z tvé dlaždice, Sporoměr −1 |
| **Schopnost hrdiny** | dle karty | Např. Mirra – Odvar 1 AB, Vesna – Foukačka 1 AB _(viz 7)_ |
| **Těžit** | 1 AB | Na Houbovém háji (+1 🍄) nebo Podzemním potoce (+1 💎), dokud mají zásoby a nejsou zamořené _(viz 15)_ |
| **Postavit budovu** | 1 AB + suroviny | Tábor, Kovárna nebo Kasárna na volné dlaždici _(viz 15)_ |
| **Vycvičit jednotku** | 1 AB + suroviny | Ve vlastních Kasárnách, družina max. 2 _(viz 15)_ |
| **Prorazit zeď** | 2 AB | **Jen když už nikde na desce není volný průchod do neznáma** a Srdce chrámu ještě nebylo objeveno: dlaždice se položí vedle tebe a otevře ti průchod |

Akce lze libovolně kombinovat a opakovat, dokud máš AB. Nevyužité AB propadají.

### 4.3 Konec tahu
- Stojíš-li na **zamořené dlaždici**, dostaneš 1 žeton jedu.
- Stojíš-li ve **svém Táboře**, vyléčíš 1 život _(viz 15)_.
- Tah přechází na dalšího hráče.

## 5. Konec kola – houba roste
Když odehrají všichni hráči, nastane **růst Mycelia**:
1. Server hodí **kostkou spor (k6)** – spory se rozšíří v padlém směru _(viz 10.5)_.
2. Padne-li **6** → výtrysk, Sporoměr **+1**.
3. Za každých **5 zamořených dlaždic** na stole Sporoměr **+1** (počítá se každé kolo znovu).

_Hodnoty ověřeny simulací (krok 1.10, viz [BALANC.md](BALANC.md))._

Hráči tak musí balancovat: honit poklady pro sebe, nebo pálit spory pro všechny.

## 6. Souboj

### 6.1 Kdy nastane
- Když hrdina **vstoupí na dlaždici s příšerou** (pohybem nebo průzkumem). Souboj je povinný.
- Výjimky: Šedka může dlaždicí projít bez souboje, Vesna může bojovat na dálku (viz hrdinové).
- **Po souboji tah končí** (bez ohledu na výsledek a zbylé AB).

### 6.2 Průběh
1. **Před hodem** může hrdina použít kouzla „před hodem“ (např. Ohnivá jiskra).
2. **Server hodí 2 kostkami (2k6)** – ve hře 3D animace hodu, výsledek určuje server.
3. **Po hodu** může hrdina použít kouzla „po hodu“ (Přehoz osudu).
4. Spočítá se **útok hrdiny**:

   **útok = 2k6 + síla hrdiny + bonusy zbraní + bonusy kouzel + družina a Kovárna − postihy** _(postihy viz 11, družina viz 15)_

5. Porovná se se **sílou příšery**.

### 6.3 Výsledek
| Výsledek | Podmínka | Co se stane |
|---|---|---|
| **Výhra** | útok ≥ síla | Příšera zmizí, hrdina zůstane na dlaždici, získá její slávu, efekt „po porážce“ a **losuje kořist** _(viz níž)_ |
| **Prohra** | útok < síla | Hrdina **−1 život** (nebo efekt příšery) a **ustoupí**. Příšera zůstává na dlaždici |

**Kořist.** Poražená příšera vždycky něco nechá: hrdina vylosuje **žeton kořisti ze sáčku**,
silná příšera (síla **8 a víc**) dá **2 žetony**. Sáček má 38 žetonů, po vyprázdnění se znovu zamíchá:

| Žeton | Počet | Co dá |
|---|---|---|
| 🍄 **Houby** | 8 | +1 houba na stavby a družinu _(viz 15)_ |
| 💎 **Krystaly** | 8 | +1 krystal |
| ❤ **Léčivá šťáva** | 6 | vyléčí 2 životy; při plném zdraví +1 sláva |
| 🗝 **Klíč** | 4 | klíč k truhle; když už jeden máš, zůstane ležet na dlaždici |
| ◆ **Poklad** | 8 | vytáhneš poklad ze sáčku pokladů – zbraň, kouzlo nebo relikvii _(viz 9.3)_ |
| ★ **Vzácná trofej** | 4 | +2 slávy |

Ve hře se kořist ukáže v okně výsledku souboje.

- **Ústup** = návrat na dlaždici, ze které hrdina přišel.
- **Dvě šestky** = vždy výhra. **Dvě jedničky** = vždy prohra.
- Příšera, která zůstala, čeká na dlaždici – kdokoli s ní může bojovat později.
- Proti **Houbové královně** platí její zvláštní pravidla (viz 8).
- **Družina při prohře** _(viz 15)_: Krystalový golem schytá zásah místo hrdiny (hrdina nic neztratí), jinak padne jeden Houbový skřet.

### 6.4 Příklad
Borek s Kamenným palcátem (+2) vstoupí na Doupě, vylosuje se **Muchomůrkový obr (síla 10)**.
Před hodem použije Ohnivou jiskru (+3). Padne 4 + 2 = 6.
Útok = 6 + 0 + 2 + 3 = **11 ≥ 10** → výhra, Borek získá 3 slávy, obr je silný → losuje **2 žetony kořisti**, tah končí.

### 6.5 Šance (pro balanc)
Pravděpodobnost, že 2k6 + bonus **dosáhne aspoň** síly příšery:

| Bonus \ Síla | 5 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|
| +0 | 83 % | 58 % | 42 % | 28 % | 17 % | 8 % |
| +1 | 92 % | 72 % | 58 % | 42 % | 28 % | 17 % |
| +2 | 97 % | 83 % | 72 % | 58 % | 42 % | 28 % |
| +3 | 97 % | 92 % | 83 % | 72 % | 58 % | 42 % |
| +4 | 97 % | 97 % | 92 % | 83 % | 72 % | 58 % |
| +6 | 97 % | 97 % | 97 % | 97 % | 92 % | 83 % |

Max 97 % kvůli dvěma jedničkám (automatická prohra), min 3 % díky dvěma šestkám (automatická výhra).

## 7. Hrdinové
Každý hrdina má **životy**, **sílu** (bonus k hodu v souboji) a **1 schopnost**.
Každý hrdina je ve hře jen jednou. Po balancu mají všichni sílu 0 – bonusy v souboji dávají zbraně a kouzla.

| # | Hrdina | Životy | Síla | Schopnost |
|---|---|---|---|---|
| 1 | **Mirra, bylinkářka** | 6 | 0 | **Odvar** – Odpočinek léčí o 1 život víc. Za 1 AB vyléčí 1 život jinému hrdinovi na své dlaždici. **Začíná s kouzlem Léčivý pyl.** |
| 2 | **Borek, mechový rytíř** | 7 | 0 | **Mechová zbroj** – na zamořené dlaždici nedostává jed na konci tahu. |
| 3 | **Vesna, sporová lovkyně** | 5 | 0 | **Foukačka** – může bojovat s příšerou na **sousední** dlaždici, aniž by na ni vstoupila. Střelba stojí 1 AB a ukončí tah. Když prohraje, nezraní se, příšera jen zůstane. |
| 4 | **Kamenec, chrámový strážník** | 7 | 0 | **Znalost chrámu** – při průzkumu táhne 2 dlaždice z balíčku, jednu položí a druhou vrátí pod balíček. **Srdce chrámu vrátit nesmí.** |
| 5 | **Žár, plamenný mnich** | 6 | 0 | **Plamenná dlaň** – Spálit spory stojí jen 1 AB a může pálit i na sousední dlaždici. |
| 6 | **Šedka, lupička** | 5 | 0 | **Stín** – může projít dlaždicí s příšerou bez souboje (nesmí na ní skončit). Truhlu otevře i bez klíče, když hodí **6** (max. 1 pokus za tah, stojí 1 AB). |

### Vzhled (podklad pro 3D, krok 4.4)
Všichni jsou low-poly figurky na šestibokém podstavci, výška ~1,5 hexagonu, žádné kulaté tvary.

- **Mirra** – zelená kápě z hranatých listů, proutěný košík u boku, hůl zakončená malou oranžovou houbou
- **Borek** – mohutná zbroj z kamenných plátů porostlých mechem, štít ve tvaru šestiúhelníku, krátký meč
- **Vesna** – štíhlá, kožená zbroj, maska proti sporám s tyrkysovými skly, dlouhá foukačka přes záda
- **Kamenec** – starý strážce v šedém plášti, kamenná maska chrámu, těžké kopí s runami
- **Žár** – mnich v červenooranžovém rouchu, holá hlava, ruce obalené plamenem (svítící částice)
- **Šedka** – tmavě fialový plášť s kapucí, šála přes obličej, dvě dýky, váček s paklíči

### Pozn. k balancu (krok 1.10)
Po simulaci 4000 her vyhrává každý hrdina v **18–23 %** her (férový podíl ≈ 19 %).
Změny oproti první verzi: Borek ztratil sílu +1 (byl moc silný), Šedka otevírá truhly jen na 6
a max. 1× za tah (byla nejsilnější), Mirra, Kamenec a Žár dostali víc životů, Mirra startovní kouzlo.
Detaily v [BALANC.md](BALANC.md).

## 8. Příšery a královna
Příšery leží jako **žetony v sáčku**. Na **každé nově objevené dlaždici** (kromě Svatyně a Srdce chrámu)
server hned vylosuje žeton a příšera na hrdinu vyskočí – souboj začne okamžitě _(viz 10.2)_.

**Čím hlouběj, tím horší:** síla vylosované příšery je omezená vzdáleností dlaždice od Brány
(počet dlaždic vzdušnou čarou):

| Vzdálenost od Brány | 1 | 2 | 3 | 4–5 | 6+ |
|---|---|---|---|---|---|
| Nejvyšší síla příšery | 5 | 6 | 7 | 8 | bez omezení |

Na **Doupěti** je strop o **2 vyšší**. Ze sáčku se vezme nejsilnější žeton, který se pod strop vejde
(když žádný, tak nejslabší). Když se sáček vyprázdní, znovu se naplní (bez Sporové matky).

**Síla** příšery se porovnává s útokem hrdiny v souboji _(viz 6, hod 2 kostek má průměr 7)_.
Pokud příšera nemá jiný efekt, platí **standardní výsledek**:
výhra → příšera zmizí a hrdina získá její **slávu**; prohra → hrdina −1 život a ustoupí, příšera zůstává.

| # | Příšera | Síla | Počet | Sláva | Zvláštní efekt |
|---|---|---|---|---|---|
| 1 | **Plíživá bedla** | 5 | 9× | 1 | – |
| 2 | **Sporový obláček** | 6 | 6× | 1 | Při prohře dostaneš **jed** místo zranění. Když zmizí, jeho dlaždice se **zamoří**. |
| 3 | **Kořenový had** | 7 | 5× | 2 | Při prohře **−1 život a omráčení** (příští tah vynecháš). |
| 4 | **Plesnivý kostlivec** | 8 | 4× | 2 | Padlý strážce chrámu. Po porážce vždy upustí **klíč**. |
| 5 | **Lišejníkový mimik** | 9 | 3× | 2 | Vypadá jako truhla. Po porážce dostaneš **poklad z truhly** zdarma. |
| 6 | **Muchomůrkový obr** | 10 | 2× | 3 | Při prohře **−2 životy**. |
| 7 | **Sporová matka** | 11 | 1× | 4 | Dokud žije, na konci každého kola **zamoří všechny sousední dlaždice**. |

Celkem **30 žetonů**.

### Houbová královna (boss)
Sídlí na dlaždici **Srdce chrámu**, která se objeví ve spodní třetině balíčku.

| Síla | Životy | Sláva |
|---|---|---|
| 10 → 9 → 8 | 3 | +2 za každý zásah, **+5** za poslední zásah |

- **Raněná královna slábne:** každý zásah jí sníží sílu o 1 (10, pak 9, pak 8).
- Každý **vyhraný** souboj jí sebere 1 život a hrdina **ustoupí** (královna zůstává na trůnu, dokud žije).
  Bojovat s ní může postupně více hráčů – vzniká závod o poslední úder.
- **Prohra:** hrdina −2 životy, ustoupí a **Sporoměr +1**.
- **Hněv královny:** po každém zásahu se zamoří všechny dlaždice sousedící se Srdcem chrámu.
- Když přijde o poslední život, hra končí _(viz 2)_.

### Vzhled (podklad pro 3D, krok 4.5)
- **Plíživá bedla** – malá hnědá houba s hranatým kloboukem a dvěma nožkami, kolébavá chůze
- **Sporový obláček** – vznášející se shluk zelených krystalků, uvnitř svítí
- **Kořenový had** – článkované tělo z kořenů, hlava jako dřevěný klín
- **Plesnivý kostlivec** – hranatý kostlivec v rezavé zbroji strážců, z očí mu raší houbičky
- **Lišejníkový mimik** – truhla porostlá lišejníkem, víko se otevře jako tlama se zuby
- **Muchomůrkový obr** – velká postava s červeným tečkovaným kloboukem, ruce jako kmeny
- **Sporová matka** – nafouklá fialová houba na pavoučích nohách, z pórů práší spory
- **Houbová královna** – vysoká postava z prolínajících se plodnic, koruna z fialových a tyrkysových klobouků, svítí; trůn z podhoubí

## 9. Předměty

### 9.1 Inventář
| Slot | Max | Poznámka |
|---|---|---|
| **Zbraně** | 2 | Bonusy obou zbraní se **sčítají** (dvě ruce) |
| **Kouzla** | 2 | Jednorázová, po použití se odhodí |
| **Klíč** | 1 | Na otevření truhly, po použití se odhodí |
| **Relikvie** | neomezeně | Jen body slávy, nedají se ztratit |

- **Sebrání** předmětu ze své dlaždice: **0 AB**.
- **Zahození / přeskládání** ve svém tahu: zdarma. Zahozený předmět zůstává ležet na dlaždici.
- Když je slot plný, musíš si vybrat, co zahodíš.

### 9.2 Truhly a klíče
- Truhly stojí na dlaždicích se symbolem truhly _(viz 10.3)_.
- **Otevření:** 1 AB + odhodíš klíč (Šedka může bez klíče, viz hrdinové).
- Otevřením získáš **+1 slávu** a **1 náhodný poklad** ze sáčku pokladů. Truhla zmizí.
  Když je sáček prázdný, dostaneš jen slávu.
- **Klíče** upouští Plesnivý kostlivec a leží na dlaždicích se symbolem klíče _(viz 10.3)_.

### 9.3 Sáček pokladů (31 žetonů)

**Zbraně** – trvalý bonus k hodu v souboji

| Zbraň | Bonus | Počet | Zvláštní |
|---|---|---|---|
| Bylinkářský srp | +1 | 4× | – |
| Kamenný palcát | +2 | 3× | – |
| Kopí strážců | +2 | 2× | Proti královně **+4** |
| Plamenná sekera | +3 | 2× | Po vyhraném souboji zdarma vyčistí spory na tvé dlaždici |

**Kouzla** – jednorázová, použití stojí 0 AB

| Kouzlo | Počet | Účinek |
|---|---|---|
| Ohnivá jiskra | 3× | +3 k jednomu hodu v souboji (vyhlásit před hodem) |
| Léčivý pyl | 3× | Vyléčí 3 životy, odstraní všechen jed a kletbu |
| Přehoz osudu | 2× | Po hodu v souboji hoď znovu, platí nový hod |
| Kořenový skok | 2× | Přesun na libovolnou objevenou svatyni |
| Čistý vítr | 2× | Vyčistí tvou a sousední dlaždice, Sporoměr −1 |

**Relikvie** – body slávy na konci hry

| Relikvie | Sláva | Počet |
|---|---|---|
| Amulet strážců | 2 | 3× |
| Srdeční krystal | 3 | 2× |
| Svatá lampa | 3 | 2× |
| Koruna prvního opata | 5 | 1× |

### Vzhled (podklad pro 3D, krok 4.6)
- **Truhla** – hranatá dřevěná truhla s kovovým kováním, víko se odklopí a vyletí zlaté úlomky
- **Klíč** – velký kovový klíč s šestiúhelníkovým očkem
- **Zbraně a kouzla** – na dlaždici leží jako malá ikona na hexagonovém podstavci, svítí podle typu
  (zbraň = bílá, kouzlo = modrá, relikvie = zlatá)
- **Kostky** – šestiboké kostky s ostrými hranami a zkosenými rohy, tečky jako vyřezané hexagony

## 10. Dlaždice

### 10.1 Tvar a napojení
- Každá dlaždice je **šestiúhelník** (velký hex poskládaný z malých hexagonových sloupků).
- Má **6 hran**, na některých jsou **průchody**. Hrany číslujeme **1–6 po směru hodin, 1 = nahoře**.
- Mezi dvěma dlaždicemi se dá projít, jen když mají průchod **obě** společné hrany.
- **Hory a stezky:** přírodní dlaždice (chodby, doupata, průsmyky, háje…) mají místo zdí **skalní hřebeny a štíty**.
  Cesta vede jen po stezce od průchodu ke středu – kde je skála, tudy se nejde. Na mapě tak vzniká
  klikaté bludiště: ostré zatáčky, slepé rokle, odbočky. Postavené místnosti (Brána, Svatyně, Pokladnice,
  Strážnice, Srdce) mají rovné zdi.

### 10.2 Pokládání při průzkumu
Všechny dlaždice leží v **jednom balíčku rubem nahoru** – nikdo neví, co přijde. Srdce chrámu je zamíchané
ve spodní třetině.

1. Hrdina stojí u **otevřeného průchodu, za kterým ještě nic není** (ve hře modré pole 🧭) a vykročí tam
   (1 AB, s kletbou Kořeny v nohou 2 AB).
2. Vytáhne **vrchní dlaždici** z balíčku. _Kamenec táhne 2, jednu vybere a druhou vrátí pod balíček._
3. Dlaždici položí na to místo a **natočí ji tak, aby měla průchod zpátky** k dlaždici, ze které přišel
   (v UI šipky ⟲ ⟳; když je jen jedno možné natočení, položí se sama). Ostatní hrany se nemusí shodovat.
4. Hrdina **na novou dlaždici hned vstoupí**.
5. Hned se vyhodnotí:
   - **příšera** – na každé nové dlaždici kromě Svatyně a Srdce chrámu se vylosuje příšera _(viz 8)_
     a **okamžitě se bojuje** _(viz 6)_. Výhra = hrdina zůstane a bere kořist; prohra = zranění
     a ústup zpátky, příšera na dlaždici čeká na dalšího odvážlivce.
   - **truhla / klíč** → položí se na dlaždici
   - **zamořeno** → dlaždice se zamoří
   - **Srdce chrámu** → objeví se Houbová královna a hrdina s ní hned bojuje
6. Souboj ukončí tah. Bez příšery (Svatyně) můžeš pokračovat – i dál zkoumat, dokud máš AB.

### 10.3 Seznam dlaždic

| Dlaždice | Průchody | Počet | Symbol / efekt |
|---|---|---|---|
| **Brána chrámu** | 6 | 1 (start) | Bezpečné místo – nikdy se nezamoří |
| **Chodba** | 2 | 8 | – |
| **Rozcestí** | 3 | 6 | – |
| **Velká síň** | 4 | 3 | – |
| **Doupě** | 2–3 | 14 | Příšera (i s ostrou zatáčkou) |
| **Pokladnice** | 1–2 | 7 | Truhla |
| **Strážnice** | 2 | 5 | Klíč |
| **Svatyně** | 3 | 4 | Léčení při odpočinku +1, **nikdy se nezamoří** |
| **Kořenový průchod** | 2 | 3 | Portál – za 1 AB přesun na jiný objevený kořenový průchod |
| **Zamořený sál** | 3 | 4 | Hned po položení zamořený |
| **Srdce chrámu** | 1 | 1 | Doupě Houbové královny |
| **Houbový háj** | 2–3 | 4 | Obří houby (podzemní les) |
| **Podzemní potok** | 2–4 | 4 | Voda kolem kamenné hráze |
| **Horský průsmyk** | 2–3 | 7 | Úzká stezka mezi vysokými štíty – ostrá zatáčka, zatáčka nebo odbočka |

Plná sada má **70 dlaždic** + startovní Bránu.

### 10.4 Velikost balíčku podle počtu hráčů
Aby hra netrvala moc dlouho, před hrou se náhodně odeberou dlaždice
ze všech typů **kromě Svatyní a Kořenových průchodů**:

| Hráči | Dlaždic v balíčku |
|---|---|
| 2 | 24 |
| 3 | 30 |
| 4 | 38 |
| 5 | 44 |

Srdce chrámu se vždy vmíchá do spodní třetiny balíčku _(viz 10.2)_.

### 10.5 Spory a jejich šíření
- Zamořená dlaždice má na sobě **žeton spor** (ve 3D zelená mlha a svítící houbičky).
- **Šíření na konci kola** – server hodí **kostkou spor (k6)** = směr 1–6.
  Každá zamořená dlaždice zamoří sousední dlaždici v tomto směru,
  pokud jsou **propojené průchodem** a soused není Brána ani Svatyně.
- Spálením spor (akce, kouzlo, sekera) se žeton z dlaždice odstraní.

### Vzhled (podklad pro 3D, krok 4.8)
- Kamenné hexagonové sloupky různé výšky (mírně nerovná podlaha), okraje se zdmi z kvádrů
- **Chodby / síně** – šedozelený kámen, mech ve spárách
- **Doupě** – tmavší kámen, kosti, škrábance
- **Pokladnice** – zlatavé dlaždice, rozbité vázy
- **Svatyně** – bílý kámen, svítící oltář, modré světlo
- **Kořenový průchod** – obří kořeny tvořící oblouk, svítí tyrkysově
- **Zamořený sál** – fialovozelené houby, mlha
- **Srdce chrámu** – trůn z podhoubí, pulzující fialové světlo, vyšší sloupy kolem dokola

## 11. Zranění, léčení, kletby, smrt

### 11.1 Životy
- Každý hrdina má **maximum životů** podle své karty. Léčením nelze maximum překročit.
- Životy se ztrácejí prohrou v souboji, jedem a efekty příšer.

### 11.2 Jed
- Hrdina může mít **max. 3 žetony jedu**.
- Každý žeton = **−1 k útoku** v souboji.
- **Na začátku tahu**, má-li hrdina aspoň 1 jed, server hodí k6: na **1–2 ztrácí 1 život**.
- Jed se dostává: koncem tahu na zamořené dlaždici, prohrou se Sporovým obláčkem.
- Když by hrdina dostal **4. jed**, místo toho dostane **kletbu**.

### 11.3 Kletby
Hrdina může nést **jen 1 kletbu**. Nová kletba nahradí starou. Server ji losuje:

| Kletba | Účinek |
|---|---|
| **Kořeny v nohou** | Pohyb stojí 2 AB místo 1 |
| **Plesnivé ruce** | Nemůžeš používat kouzla |
| **Mlha v hlavě** | Nemůžeš provést průzkum |

### 11.4 Léčení – přehled
| Zdroj | Životy | Jed | Kletba |
|---|---|---|---|
| Odpočinek mimo svatyni (2 AB) | +1 | −1 | – |
| Odpočinek na svatyni (2 AB) | +2 | všechen | ano |
| Mirra – Odvar (1 AB, jiný hrdina) | +1 | – | – |
| Mirra – vlastní odpočinek | +1 navíc | – | – |
| Léčivý pyl (kouzlo) | +3 | všechen | ano |

### 11.5 Omráčení
- Omráčený hrdina **vynechá příští tah**, pak omráčení zmizí.
- Způsobuje ho prohra s Kořenovým hadem a pád na 0 životů _(viz 11.6)_.

### 11.6 Pád (0 životů)
Když hrdina klesne na **0 životů**, **padne do podhoubí**:
1. Jeho **kouzla a klíč** zůstanou ležet na dlaždici, kde padl – při pádu v souboji je to dlaždice,
   kam ustoupil, ne doupě příšery (kdokoli je může sebrat).
   **Zbraně a relikvie** si nechá.
2. Figurka se přesune do **svého Tábora**, jinak na **nejbližší objevenou Svatyni** (nebo Bránu chrámu).
   **Družina se rozuteče** – hrdina přijde o všechny jednotky.
3. Jed a kletba zmizí, životy se nastaví na **polovinu maxima** (zaokrouhleno nahoru).
4. Hrdina je **omráčený** – vynechá příští tah. Když padne na jed na začátku svého tahu,
   vynechá rovnou tento tah.
5. **Sporoměr +1** – houba se nasytila.

Hrdina tedy nikdy nevypadne ze hry, ale pád ho stojí čas, předměty a zhorší situaci všem.

## 12. Tahák

**Tah:** jed (k6: 1–2 = −1 život) → omráčení? konec → **3 AB** (2 hráči: 4 AB) → zamořená dlaždice = +1 jed

| Akce | AB |
|---|---|
| Pohyb / průzkum / kořenový průchod | 1 |
| Otevřít truhlu (s klíčem) | 1 |
| Výměna předmětů | 1 |
| Odpočinek | 2 |
| Spálit spory (Žár 1) | 2 |
| Prorazit zeď (jen bez volného průchodu) | 2 |
| Těžit / postavit / vycvičit (+ suroviny) | 1 |
| Kouzlo, sebrat / zahodit předmět | 0 |

**Průzkum:** vykroč do neznáma → vrchní dlaždice z balíčku → natoč s průchodem zpět → vstup → příšera hned bojuje
**Souboj:** 2k6 + zbraně + kouzla + družina − jed **≥** síla příšery = výhra + los kořisti (síla 8+ = 2 losy) · méně = −1 život a ústup · po souboji konec tahu
**Konec kola:** k6 směr šíření spor · 6 = Sporoměr +1 · každých 5 zamořených = Sporoměr +1
**Konec hry:** královna 0 životů → nejvíc slávy vyhrává · Sporoměr 12 → prohrávají všichni

## 13. Slovníček
- **AB** – akční body, které hráč v tahu utrácí za akce
- **k6 / 2k6** – jedna / dvě šestistěnné kostky (hází vždy server)
- **Sporoměr** – společné počítadlo hrozby 0–12, na 12 všichni prohrají
- **Zamořená dlaždice** – dlaždice se žetonem spor, dává jed a šíří se
- **Sláva** – vítězné body
- **Ústup** – návrat na dlaždici, ze které hrdina přišel
- **Pád** – hrdina na 0 životech, vrací se na svatyni _(viz 11.6)_
- **Trofej** – žeton poražené příšery, počítá se do slávy

## 14. Hraní online
Pravidla hlídá **server** – klient jen ukazuje, co smí hráč udělat. Kostky hází server (kryptograficky bezpečná náhoda).

### 14.1 Lobby
- Hostitel založí hru a dostane **4místný kód** (nebo odkaz `?kod=XXXX`), kamarádi se připojí kódem.
- Každý si vybere jiného hrdinu. Hru spustí hostitel, když mají hrdinu všichni (2–5 hráčů).
- **Hra sám:** v menu **🤖 Hrát sám** + počet soupeřů (1–4) – místnost rovnou s počítači, nikdo další se nepřipojí.
  Hrdinu, kterého má počítač, si můžeš vzít (počítač si vybere jiného).
- **Počítačový hráč:** hostitel může v lobby přidat 🤖 počítač (místo chybějících kamarádů, i hru jen s počítači).
  Počítač dostane první volného hrdinu a hraje podle jednoduché strategie: dořeší souboj a dlaždici,
  sbírá poklady a otevírá truhly, při málo životech odpočívá, prozkoumává. Nabídku výměny vždy odmítne.

### 14.2 Odpojení
- Spadne-li hráči spojení, jeho hrdina zůstává na desce. Do **10 minut** se může vrátit (stačí obnovit stránku).
- Je-li odpojený hráč na tahu, ostatní vidí odpočet a po **20 s** odehraje tah za něj **autopilot**
  (co nejbezpečněji: dořeší rozhodnutí a ukončí tah).
- Kdo hru opustí tlačítkem _Odejít_, zůstává ve hře jako odpojený a hraje za něj autopilot.

### 14.3 Ovládání
| Co | Myš / prst | Klávesa |
|---|---|---|
| Jít, prozkoumat, střílet, kouzlit | klik na zvýrazněné pole (👣 🧭 🏹 ✦ ♨); na dotyku 1. ťuknutí popis, 2. potvrzení | – |
| Otáčet / přibližovat kameru | táhnout / kolečko (dva prsty) | – |
| Sledovat tah | 📷 Sledovat tah | Mezerník |
| Celá deska | 🗺 Celá deska | H |
| Ukončit tah / odpočinout | tlačítka na kartě hrdiny | E / R |
| Nápověda | ❔ | ? |

- **Rychlé reakce** 👍 😱 😂 🔥 💀 🍄 – bublina nad hrdinou pro všechny hráče, nejvýš 1 za 1,5 s.
- **⚙ Nastavení:** hlasitost a _Méně animací_ (kamera nepluje ani se netočí; výchozí podle nastavení systému).

## 15. Těžba, stavby a družina

Chrám není jen k vykrádání – dá se v něm i zabydlet. Hrdina těží suroviny, staví si budovy
a cvičí družinu, která mu pomáhá v souboji. Pravidla jsou vlastní (inspirace deskovkami typu Karak,
žádná kopie). Čísla jsou v `shared/src/content/camp.ts` a `RULES.camp` v `shared/src/config.ts`.

### 15.1 Suroviny
| Surovina | Kde se těží | Zásoba na dlaždici |
|---|---|---|
| 🍄 **Houby** | Houbový háj | 4 |
| 💎 **Krystaly** | Podzemní potok | 4 |
| 🍄/💎 **Kořist** | žeton kořisti z poražené příšery _(viz 6.3)_ | 1 |

- **Těžit** stojí 1 AB, dá +1 surovinu a ubere 1 ze zásoby dlaždice. Těžit jde víckrát za tah.
- **Zamořená dlaždice se těžit nedá** – nejdřív spal spory.
- Zbývající zásobu ukazují malé houbičky / krystalky na dlaždici.

### 15.2 Budovy
Postavit stojí **1 AB + suroviny**. Stavět jde jen na dlaždici bez symbolu – **Chodba, Rozcestí,
Velká síň, Houbový háj, Podzemní potok** – a jen když na ní není příšera, truhla, zamoření ani jiná budova.
Každý druh budovy může mít hráč **jen jednou**. Budovy se nedají zbourat.

| Budova | Cena | Co umí |
|---|---|---|
| ⛺ **Tábor** | 2 🍄 | Po pádu se probereš tady (místo u Svatyně). Konec tahu v Táboře = **+1 ❤** |
| ⚒ **Kovárna** | 1 🍄 + 2 💎 | **+1 k útoku** v každém souboji |
| 🛡 **Kasárna** | 2 🍄 + 2 💎 | Když v nich stojíš, cvičíš jednotky |

### 15.3 Družina
Vycvičit stojí **1 AB + suroviny** a jde jen **ve vlastních Kasárnách**. Družina má nejvýš **2 jednotky**
a chodí s hrdinou (na desce cupitají za ním).

| Jednotka | Cena | Síla | Při prohraném souboji |
|---|---|---|---|
| 🍄 **Houbový skřet** | 2 🍄 | +1 | Jeden skřet padne (hrdina dostane zásah normálně) |
| 💎 **Krystalový golem** | 3 💎 | +2 | Schytá zásah **místo hrdiny** a rozpadne se |

- Výhra jednotky nestojí.
- Při **pádu** hrdiny (0 životů) se celá družina rozuteče.
- Platí i proti Houbové královně (golem schytá i její 2 zásahy, Sporoměr +1 ale stejně přibude).

### 15.4 Proč to tak je (balanc)
- Háj a potok jsou v balíčku vždy aspoň po 2 kusech (`keepMin`), takže suroviny jsou vzácné a o háj se dá soupeřit.
- Plná družina (golem + skřet) dá +3 – jako nejlepší zbraň, ale stojí ~3 tahy těžby a stavění a dá se ztratit.
- Tábor zkracuje cestu zpět po pádu, a tím zmírňuje trest za riskování.
- Počítačoví hráči těží, staví (Tábor → Kasárna → Kovárna) a cvičí taky.
