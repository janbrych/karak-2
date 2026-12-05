# Roadmapa projektu

Online multiplayer dungeon-crawler ve stylu Karaku – **mechaniky podobné, obsah vlastní**
(svět, hrdinové, příšery, předměty, jméno, grafika).

## Myšlenková mapa

```mermaid
mindmap
  root((Online 3D<br/>dungeon-crawler))
    1 Návrh hry
      Svět a jméno hry
      Hrdinové a schopnosti
      Příšery a boss
      Předměty: zbraně, kouzla, klíče
      Dlaždice: chodby, komnaty, portály
      Souboj kostkami
      Zranění, léčení, kletby
      Konec hry a vítěz
      Balanc čísel
    2 Herní logika
      Stav hry a datový model
      Tah hráče
      Pohyb a průzkum
      Losování dlaždic a příšer
      Souboj a odměny
      Inventář
      Testy pravidel
    3 Online server
      Colyseus server
      Lobby a kód místnosti
      Synchronizace stavu
      Validace tahů a kostky na serveru
      Odpojení a návrat hráče
    4 3D grafika
      Styl: paleta, světlo, hexagony
      Blender pipeline: skript → .glb
      Figurky hrdinů
      Figurky příšer
      Rekvizity: truhla, dveře, kostky
      Animace: chůze, útok, zásah, smrt
      Dlaždice procedurálně v kódu
      Efekty: částice, záře, mlha
    5 Klient a UI
      Vite + React Three Fiber
      Scéna a kamera
      Deska a pohyb figurek
      HUD: hráči, životy, tah
      Inventář a karta hrdiny
      Souboj: hod kostkami, záběr
      Lobby obrazovka
      Zvuky a hudba
      Mobil a výkon
    6 Testování
      Testy pravidel
      Hra ve více oknech
      Výkon a slabá zařízení
    7 Nasazení
      GitHub Actions
      Klient na Pages
      Server na Fly.io
    8 Odevzdání do školy
      README a návod
      Popis pravidel
      Ukázkové video a screenshoty
      Prezentace
```

## Kroky

Pořadí: **1 → 2 → 3 → 4 + 5 souběžně → 6 → 7 → 8**. Hotový krok = `[x]`.

### 1 Návrh hry
- [x] 1.1 Vybrat téma světa a pracovní jméno hry
- [x] 1.2 Sepsat základní pravidla: cíl hry, počet hráčů (2–5), průběh tahu
- [x] 1.3 Navrhnout 6 hrdinů: jméno, vzhled, speciální schopnost
- [x] 1.4 Navrhnout příšery (6–8 druhů) a finálního bosse: síla, odměna
- [x] 1.5 Navrhnout předměty: zbraně, kouzla, klíče, truhly, poklady
- [x] 1.6 Navrhnout dlaždice: typy (chodba, křižovatka, komnata, portál, léčivé místo), počty v balíčku
- [x] 1.7 Pravidla souboje: kostky + bonusy vs. síla příšery, výhra / remíza / prohra
- [x] 1.8 Zranění, léčení, kletby, smrt a oživení
- [x] 1.9 Konec hry a určení vítěze
- [x] 1.10 Tabulka čísel a první balanc (papírový test)
- [x] 1.11 Sepsat vše do `docs/PRAVIDLA.md`

### 2 Herní logika
- [x] 2.1 Založit monorepo: `client/`, `server/`, `shared/` (TypeScript)
- [x] 2.2 Datový model ve `shared/`: hráč, hrdina, dlaždice, příšera, předmět, stav hry
- [x] 2.3 Generátor dlaždic: losování, natočení, napojení chodeb
- [ ] 2.4 Pohyb: povolená pole, počet kroků, průchodnost
- [ ] 2.5 Průzkum: položení nové dlaždice, spawn příšery / truhly
- [ ] 2.6 Souboj: hod, výpočet, odměna, zranění
- [ ] 2.7 Inventář: sebrat, vyměnit, zahodit, použít kouzlo
- [ ] 2.8 Speciální schopnosti hrdinů
- [ ] 2.9 Kletby, léčení, smrt a oživení
- [ ] 2.10 Střídání tahů a konec hry
- [ ] 2.11 Unit testy pravidel (Vitest)

### 3 Online server
- [ ] 3.1 Rozjet Colyseus server lokálně
- [ ] 3.2 Lobby: vytvořit místnost, kód místnosti, připojit se přezdívkou
- [ ] 3.3 Výběr hrdiny v lobby, start hry hostitelem
- [ ] 3.4 Schema stavu hry a synchronizace na klienty
- [ ] 3.5 Akce hráčů jako zprávy, validace na serveru
- [ ] 3.6 Kostky a losování jen na serveru (anti-cheat)
- [ ] 3.7 Odpojení a návrat do rozehrané hry
- [ ] 3.8 Test: 3+ hráči v různých oknech

### 4 3D grafika
- [ ] 4.1 Definovat styl: paleta barev, světlo, velikost hexagonů
- [ ] 4.2 Blender pipeline: Python skript → export `.glb` + render náhledu
- [ ] 4.3 Testovací figurka hrdiny + plošina → schválení stylu
- [ ] 4.4 Všech 6 hrdinů
- [ ] 4.5 Příšery a boss
- [ ] 4.6 Rekvizity: truhla, dveře, kostka, předměty na zemi
- [ ] 4.7 Kostry a animace: idle, chůze/skok, útok, zásah, smrt
- [ ] 4.8 Procedurální dlaždice z hexagonových sloupků (v kódu)
- [ ] 4.9 Animace odkrytí dlaždice (vyskládání z kousků)
- [ ] 4.10 Efekty: částice, záře, mlha, rozpad příšery

### 5 Klient a UI
- [ ] 5.1 Vite + React + React Three Fiber, první scéna
- [ ] 5.2 Kamera: otáčení, zoom, sledování aktivního hráče
- [ ] 5.3 Vykreslení desky ze stavu hry
- [ ] 5.4 Načtení figurek `.glb`, pohyb s animací
- [ ] 5.5 Klikání: výběr pole, zvýraznění možných tahů
- [ ] 5.6 Lobby obrazovka: přezdívka, kód, výběr hrdiny
- [ ] 5.7 HUD: hráči, životy, čí je tah, log událostí
- [ ] 5.8 Karta hrdiny a inventář
- [ ] 5.9 Souboj: 3D hod kostkami, přiblížení kamery, výsledek
- [ ] 5.10 Obrazovka konce hry
- [ ] 5.11 Zvuky a hudba
- [ ] 5.12 Mobil: dotykové ovládání, výkon

### 6 Testování
- [ ] 6.1 Všechny unit testy zelené
- [ ] 6.2 Celá hra 2–5 hráčů ve více oknech
- [ ] 6.3 Odpojení / návrat uprostřed hry
- [ ] 6.4 Výkon na slabém notebooku a mobilu
- [ ] 6.5 Testovací hra s kamarády, sepsat chyby a opravit

### 7 Nasazení
- [ ] 7.1 Produkční build klienta i serveru
- [ ] 7.2 Účet na Fly.io (zakládá Jan) + `fly.toml`
- [ ] 7.3 Klient na GitHub Pages
- [ ] 7.4 GitHub Actions: auto deploy po pushi
- [ ] 7.5 Ověřit hru online přes odkaz

### 8 Odevzdání do školy
- [ ] 8.1 README: o hře, jak spustit, odkaz na hru
- [ ] 8.2 `docs/PRAVIDLA.md` finální verze
- [ ] 8.3 Screenshoty a krátké video
- [ ] 8.4 Popis architektury (klient / server / modely)
- [ ] 8.5 Prezentace
