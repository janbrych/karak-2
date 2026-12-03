# Balanc – simulace (krok 1.10)

Místo ručního papírového testu jsme napsali **simulátor pravidel**
([tools/balance_sim.py](../tools/balance_sim.py)), který odehraje tisíce her s jednoduchými boty.

```bash
python3 tools/balance_sim.py 1000 42   # počet her pro každý počet hráčů, seed
```

Všechna čísla pravidel jsou v `CONFIG`, `HEROES`, `MONSTERS`, `TREASURES` a `TILES` na začátku souboru.
Když se pravidla změní, stačí upravit čísla a spustit znovu.

## Co bot umí
- Hledá nejlepší cíl podle hodnoty a vzdálenosti: souboj (když má šanci ≥ 45 %), truhla, klíč, předměty,
  průzkum, pálení spor (když je Sporoměr vysoko), svatyně (když je zraněný).
- Používá kouzla: Ohnivou jiskru, když zvedne šanci na výhru; Přehoz osudu po prohraném hodu;
  Léčivý pyl při 2 životech; Čistý vítr při Sporoměru 8+.
- Schopnosti hrdinů: Šedka prochází kolem příšer, Vesna střílí na sousední dlaždici,
  Kamenec vybírá ze 2 dlaždic, Žár pálí levně, Borek ignoruje jed, Mirra léčí víc.
- **Neumí:** léčit ostatní (Mirra – Odvar), vyměňovat předměty, Kořenový skok. Skuteční hráči budou hrát lépe,
  takže reálná šance na výhru bude spíš vyšší.

## Průběh ladění

| Verze | Změna | Výhra hráčů | Problém |
|---|---|---|---|
| 1 | původní pravidla | 6–15 % | Královna (síla 13) skoro neporazitelná, Sporoměr +1 každé kolo → téměř vždy prohra |
| 2 | královna síla 10, výtrysk jen na 6, Sporoměr +1 za 5 zamořených | 38–58 % | Hra moc dlouhá (36+ kol), hodně her se zaseklo na limitu |
| 3 | oprava bota (nepokouší se prozkoumávat prázdný balíček, nakonec zaútočí na královnu) | 44–59 % | Pořád moc proher |
| 4 | menší balíček (24/30/38/44), královna slábne po zásahu, 2 hráči mají 4 AB | 72–75 % | Borek a Šedka moc silní |
| 5 | Borek bez síly +1, Kamenec a Žár víc životů, Mirra startovní kouzlo, Šedka paklíč na 6 a max. 1× za tah | **60–68 %** | ✅ vyrovnaní hrdinové |

## Finální výsledek (1000 her pro každý počet hráčů)

| Hráči | Výhra | Prohra | Kol | Tahů celkem | Dlaždic | Královna se objeví v kole | Pádů za hru |
|---|---|---|---|---|---|---|---|
| 2 | 60 % | 40 % | 19,9 | ~40 | 25,5 | 11,8 | 0,06 |
| 3 | 59 % | 41 % | 17,9 | ~54 | 31,7 | 10,3 | 0,77 |
| 4 | 67 % | 33 % | 17,3 | ~69 | 39,4 | 10,1 | 0,65 |
| 5 | 68 % | 31 % | 16,8 | ~84 | 45,3 | 9,9 | 0,64 |

Žádná hra se nezasekla (mapa se nikdy neuzavřela) a žádná nepřekročila limit 60 kol.

### Hrdinové
Podíl her, ve kterých hrdina vyhrál (průměr přes 2–5 hráčů). Férový podíl je cca **19 %**.

| Hrdina | Výhra | Průměrná sláva |
|---|---|---|
| Mirra | 18,0 % | 6,8 |
| Borek | 19,3 % | 6,7 |
| Vesna | 21,2 % | 7,9 |
| Kamenec | 19,4 % | 6,9 |
| Žár | 19,3 % | 7,0 |
| Šedka | 22,8 % | 7,5 |

### Odkud se bere sláva
Trofeje 30 %, královna 25 %, spálené spory 22 %, truhly 12 %, relikvie 10 %.
Všechny zdroje mají smysl – žádná strategie není jediná správná.

## Závěr
- Hra je napínavá: hráči vyhrají zhruba ve **2 ze 3 her**, jinak je pohltí houba.
- Délka 17–20 kol odpovídá cíli 40–60 minut.
- Hrdinové jsou vyrovnaní (rozdíl max. ~5 procentních bodů).
- Po implementaci (krok 2) se simulace dá napojit přímo na skutečnou herní logiku.
