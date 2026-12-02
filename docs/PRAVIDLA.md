# Pravidla – Sežeru háže jako jerky

> Pracovní verze. Sekce označené _(krok X.Y)_ se doplní v dalších krocích roadmapy.

## 1. Přehled
- **Hráči:** 2–5, online, každý ovládá jednoho hrdinu
- **Délka:** 40–60 minut
- **Typ:** soutěživý průzkum dungeonu se společnou hrozbou – hráči si konkurují o poklady,
  ale pokud nechají houbu přerůst, **prohrají všichni**

## 2. Cíl hry
Hra končí, když nastane jedna z událostí:

1. **Houbová královna je poražena** → vyhrává hráč s **nejvíc body slávy**.
   Kdo královnu porazil, dostane bonus +5 slávy.
2. **Sporoměr dosáhne maxima (12)** → Mycelium ovládlo chrám, **prohrávají všichni**.

**Sláva** se získává za poražené příšery, otevřené truhly a nalezené relikvie _(hodnoty v krocích 1.4, 1.5)_.
Při shodě vyhrává hráč s více relikviemi, pak s více životy.

## 3. Příprava
1. Každý hráč si vybere hrdinu _(krok 1.3)_ a dostane jeho kartu, plné životy a prázdný inventář.
2. Na střed se položí startovní dlaždice **Brána chrámu**, všechny figurky stojí na ní.
3. Balíček dlaždic se zamíchá, dlaždice **Srdce chrámu** (doupě královny) se vmíchá
   do **spodní třetiny** balíčku, aby se neobjevila hned _(krok 1.6)_.
4. Sporoměr se nastaví na **0**.
5. Začínající hráč se vylosuje, hraje se po směru (pořadí připojení v lobby).

## 4. Průběh tahu
Tah hráče má 3 fáze:

### 4.1 Začátek tahu
- Vyhodnotí se trvalé efekty na hrdinovi (jed, kletby) _(krok 1.8)_.
- Pokud je hrdina **omráčený**, tah končí a omráčení zmizí.

### 4.2 Akce – hráč má **3 akční body (AB)**
| Akce | Cena | Popis |
|---|---|---|
| **Pohyb** | 1 AB | Posun na sousední propojenou dlaždici |
| **Průzkum** | 1 AB | Pohyb chodbou, za kterou ještě nic není → táhne se nová dlaždice a položí se. **Po průzkumu se už nesmíš hýbat.** |
| **Souboj** | – | Povinný, když vstoupíš na dlaždici s příšerou. Po souboji tah končí _(krok 1.7)_ |
| **Otevřít truhlu** | 1 AB | Potřebuješ klíč _(krok 1.5)_ |
| **Výměna předmětů** | 1 AB | S hráčem na stejné dlaždici, pokud oba souhlasí |
| **Odpočinek** | 2 AB | Na svatyni: vyléčíš 2 životy; jinde: 1 život |
| **Spálit spory** | 2 AB | Odstraní zamoření z tvé dlaždice, Sporoměr −1 |

Nevyužité AB propadají.

### 4.3 Konec tahu
- Stojíš-li na **zamořené dlaždici**, dostaneš 1 žeton jedu.
- Tah přechází na dalšího hráče.

## 5. Konec kola – houba roste
Když odehrají všichni hráči, nastane **růst Mycelia**:
1. Sporoměr **+1**.
2. Server hodí kostkou spor – vybrané dlaždice se zamoří _(krok 1.6)_.
3. Za každých 5 zamořených dlaždic na stole Sporoměr **+1** navíc.

Hráči tak musí balancovat: honit poklady pro sebe, nebo pálit spory pro všechny.

## 6. Souboj _(krok 1.7)_
## 7. Hrdinové
Každý hrdina má **životy**, **sílu** (bonus k hodu v souboji) a **1 schopnost**.
Každý hrdina je ve hře jen jednou.

| # | Hrdina | Životy | Síla | Schopnost |
|---|---|---|---|---|
| 1 | **Mirra, bylinkářka** | 5 | 0 | **Odvar** – Odpočinek léčí o 1 život víc. Za 1 AB vyléčí 1 život jinému hrdinovi na své dlaždici. |
| 2 | **Borek, mechový rytíř** | 7 | +1 | **Mechová zbroj** – na zamořené dlaždici nedostává jed na konci tahu. |
| 3 | **Vesna, sporová lovkyně** | 5 | 0 | **Foukačka** – může bojovat s příšerou na **sousední** dlaždici, aniž by na ni vstoupila. Když prohraje, nezraní se, příšera jen zůstane. |
| 4 | **Kamenec, chrámový strážník** | 6 | 0 | **Znalost chrámu** – při průzkumu táhne 2 dlaždice, jednu položí a druhou vrátí pod balíček. |
| 5 | **Žár, plamenný mnich** | 5 | 0 | **Plamenná dlaň** – Spálit spory stojí jen 1 AB a může pálit i na sousední dlaždici. |
| 6 | **Šedka, lupička** | 5 | 0 | **Stín** – může projít dlaždicí s příšerou bez souboje (nesmí na ní skončit). Truhlu otevře i bez klíče, když hodí 5+. |

### Vzhled (podklad pro 3D, krok 4.4)
Všichni jsou low-poly figurky na šestibokém podstavci, výška ~1,5 hexagonu, žádné kulaté tvary.

- **Mirra** – zelená kápě z hranatých listů, proutěný košík u boku, hůl zakončená malou oranžovou houbou
- **Borek** – mohutná zbroj z kamenných plátů porostlých mechem, štít ve tvaru šestiúhelníku, krátký meč
- **Vesna** – štíhlá, kožená zbroj, maska proti sporám s tyrkysovými skly, dlouhá foukačka přes záda
- **Kamenec** – starý strážce v šedém plášti, kamenná maska chrámu, těžké kopí s runami
- **Žár** – mnich v červenooranžovém rouchu, holá hlava, ruce obalené plamenem (svítící částice)
- **Šedka** – tmavě fialový plášť s kapucí, šála přes obličej, dvě dýky, váček s paklíči

### Pozn. k balancu (krok 1.10)
- Borek je nejodolnější, ale nemá „chytrou“ schopnost.
- Vesna a Šedka jsou silné na poklady, slabší na spory.
- Mirra a Žár jsou týmoví – pomáhají všem proti prohře na Sporoměru.
- Kamenec ovlivňuje mapu – může dřív najít (nebo oddálit) doupě královny.
## 8. Příšery a královna
Příšery leží jako **žetony v sáčku**. Když průzkum odkryje dlaždici se symbolem příšery,
server vylosuje náhodný žeton a příšera se na dlaždici objeví _(krok 1.6)_.

**Síla** příšery se porovnává s hodem hrdiny v souboji _(krok 1.7, počítáno pro hod 2 kostek ≈ průměr 7)_.
Pokud příšera nemá jiný efekt, platí **standardní výsledek**:
výhra → příšera zmizí a hrdina získá její **slávu**; prohra → hrdina −1 život a ustoupí, příšera zůstává.

| # | Příšera | Síla | Počet | Sláva | Zvláštní efekt |
|---|---|---|---|---|---|
| 1 | **Plíživá bedla** | 5 | 4× | 1 | – |
| 2 | **Sporový obláček** | 6 | 3× | 1 | Při prohře dostaneš **jed** místo zranění. Když zmizí, jeho dlaždice se **zamoří**. |
| 3 | **Kořenový had** | 7 | 3× | 2 | Při prohře jsi **omráčený** (příští tah vynecháš). |
| 4 | **Plesnivý kostlivec** | 8 | 3× | 2 | Padlý strážce chrámu. Po porážce vždy upustí **klíč**. |
| 5 | **Lišejníkový mimik** | 9 | 2× | 2 | Vypadá jako truhla. Po porážce dostaneš **poklad z truhly** zdarma. |
| 6 | **Muchomůrkový obr** | 10 | 2× | 3 | Při prohře **−2 životy**. |
| 7 | **Sporová matka** | 11 | 1× | 4 | Dokud žije, na konci každého kola **zamoří všechny sousední dlaždice**. |

Celkem **18 žetonů**.

### Houbová královna (boss)
Sídlí na dlaždici **Srdce chrámu**, která se objeví ve spodní třetině balíčku.

| Síla | Životy | Sláva |
|---|---|---|
| 13 | 3 | +2 za každý zásah, **+5** za poslední zásah |

- Každý **vyhraný** souboj jí sebere 1 život. Bojovat s ní může postupně více hráčů – vzniká závod o poslední úder.
- **Prohra:** hrdina −2 životy, ustoupí a **Sporoměr +1**.
- **Remíza:** hrdina ustoupí, nic dalšího.
- **Hněv královny:** po každém zásahu se zamoří všechny dlaždice sousedící se Srdcem chrámu.
- Když přijde o poslední život, hra končí _(viz 2. Cíl hry)_.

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
- Truhly stojí na dlaždicích se symbolem truhly _(krok 1.6)_.
- **Otevření:** 1 AB + odhodíš klíč (Šedka může bez klíče, viz hrdinové).
- Otevřením získáš **+1 slávu** a **1 náhodný poklad** ze sáčku pokladů. Truhla zmizí.
- **Klíče** upouští Plesnivý kostlivec a leží na dlaždicích se symbolem klíče _(krok 1.6)_.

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
| Léčivý pyl | 3× | Vyléčí 3 životy a odstraní jed |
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
## 10. Dlaždice _(krok 1.6)_
## 11. Zranění, léčení, kletby, smrt _(krok 1.8)_
