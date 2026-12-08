---
marp: true
theme: default
paginate: true
backgroundColor: "#12160f"
color: "#e8eadf"
style: |
  h1, h2 { color: #9be36b; }
  a { color: #6fc3ff; }
  table { font-size: 0.75em; }
  img { border-radius: 8px; }
---

<!-- Prezentace (krok 8.5). Slidy jsou v Markdownu pro Marp: ve VS Code rozšíření „Marp for VS Code“,
     nebo `npx @marp-team/marp-cli docs/PREZENTACE.md --pdf` (PDF) / `--html`. -->

# Sežeru haze jako jerky

Online hra pro 2–5 hráčů v prohlížeči
3D svět ze šestiúhelníků · chrám zarostlý houbou

![w:700](img/6.2-cela-hra.jpg)

---

## O čem hra je

- Hrdinové prozkoumávají **chrám, kterým prorůstá houba**
- Bojují s příšerami, otevírají truhly, sbírají **slávu**
- Každé kolo se šíří spory – **Sporoměr** roste
- Sporoměr na 12 → **prohrají všichni**
- Kdo porazí **Houbovou královnu**, rozhodne sláva

➜ soutěžit o poklady, nebo pálit spory pro všechny?

---

## Jak se hraje

1. Hostitel založí hru → **4místný kód** pro kamarády
2. Každý si vybere hrdinu (6 hrdinů, každý má schopnost)
3. Tah: **3 akční body** – jít, prozkoumat (nová dlaždice), bojovat, odpočívat, pálit spory
4. Souboj: **2 kostky + zbraně** proti síle příšery
5. Konec kola: houba roste

![w:520](img/z8-pocitacovi-hraci.jpg)

---

## Vlastní svět

| | |
|---|---|
| Hrdinové | Mirra, Borek, Vesna, Kamenec, Žár, Šedka |
| Příšery | 7 druhů + Houbová královna |
| Dlaždice | 11 typů – chodby, svatyně, kořenové průchody, Srdce chrámu |
| Předměty | zbraně, kouzla, relikvie, klíče |

Pravidla, postavy i svět jsou vlastní – ověřené **balančním simulátorem** (tisíce simulovaných her).

---

## Grafika

- Low-poly, **všechno ze šestiúhelníků**
- Modely v **Blenderu z Python skriptů** (21 modelů) – žádné ruční modelování, dá se přegenerovat
- Dlaždice se skládají v kódu ze 37 sloupků
- Animace: chůze po dlaždicích, vyjetí dlaždice, 3D kostky, rozpad příšery, spory

![w:480](img/4.10-efekty.jpg) ![w:480](img/z7-cela-deska.jpg)

---

## Jak to funguje uvnitř

```
Prohlížeč (React + three.js)  ──akce──▶  Server (Colyseus)
        ▲                                     │
        └──── změny stavu, události ──────────┘
                     pravidla: shared/ (stejný kód pro oba)
```

- **Server rozhoduje o všem** – pravidla, kostky (kryptografická náhoda)
- Klient jen ukazuje stav a nabízí **povolené akce** → podvádět nejde
- Posílají se jen **rozdíly** stavu

---

## Online bez starostí

- **Výpadek wifi** → návrat do hry do 10 minut (stačí obnovit stránku)
- Odpojený hráč na tahu → odpočet → **autopilot** dohraje tah
- Málo hráčů → **počítačový hráč** 🤖
- **Rychlé reakce** 👍 😱 😂 🔥 💀 🍄

![w:600](img/5.7-hud.jpg)

---

## Pro každého

- 📱 Mobil: dotykové ovládání, nižší kvalita na slabých zařízeních
- ♿ Ikony na cílech (nejen barvy), hlasitost, **Méně animací**
- ⌨️ Klávesy: Mezerník, H, E, R, ?
- ❔ Nápověda přímo ve hře
- 🔊 Zvuky a hudba generované v prohlížeči – žádné soubory

![w:520](img/z10-nastaveni-ikony.jpg)

---

## Testy

- **Přes 250 automatických testů** (Vitest)
- Pravidla: stovky náhodných her – každá povolená akce projde, nic se nerozbije
- Server přes skutečné WebSockety, **multiplayer 2–5 hráčů**
- Počítačoví hráči: 50 her do konce, jen povolené tahy
- CI na GitHubu při každém pushi: typy + testy + build

---

## Jak jsem postupoval

| Větev | Co |
|---|---|
| 1 | svět a pravidla, balanční simulace |
| 2 | datový model a logika pravidel + testy |
| 3 | online server, lobby, multiplayer |
| 4 | 3D modely a efekty (Blender) |
| 5 | klient: deska, ovládání, HUD, souboj, zvuk, mobil |
| 6–7 | testování, nasazení |
| + | 10 vylepšení po testování |

Plán a stav: `ROADMAP.md`

---

## Co dál

- Nasadit online (GitHub Pages + Fly.io) a zahrát si s kamarády
- Chytřejší počítačový hráč
- Víc hrdinů a příšer

# Díky!

`github.com/janbrych/karak-2`
