# Appka do počítače

Na webu se grafika kvůli slabším prohlížečům a mobilům ořezává. Appka do počítače (Electron)
pouští stejnou hru lokálně s **plnou grafikou** a s **vlastním herním serverem uvnitř**.

## Jak hrát
| Režim | Jak |
|---|---|
| Sám proti počítači | spustit appku → 🤖 Hrát sám. Internet není potřeba. |
| Kamarádi na stejné Wi-Fi | menu **Hra → Adresa pro kamarády v síti…** – kamarádi otevřou adresu (např. `http://192.168.1.20:2567`) v prohlížeči a zadají kód místnosti. macOS / Windows se při prvním spuštění zeptá na povolení sítě. |
| Online | menu **Hra → Hrát online** – připojí se na server na Fly.io (musí být nasazený, viz [NASAZENI.md](NASAZENI.md)). |

## Grafika „ultra“ (`?efekty=2`)
Appka zapne nejvyšší kvalitu (`client/src/scene/quality.ts`):
- převzorkování – kreslí se v 1,5× vyšším rozlišení, než má displej (max 3×), hrany jsou čisté,
- 8× MSAA v postprocessingu, víc vzorků ambient occlusion (GTAO),
- stínová mapa 4096 × 4096,
- odlesky z prostředí (RoomEnvironment – kovy, krystaly a kameny se lesknou, stíny nejsou úplně černé),
- Chromium s vypnutou černou listinou grafických karet a s výkonnou GPU.

V prohlížeči jde ultra zkusit taky: přidat `?efekty=2` do adresy.

## Jak to funguje
| Soubor | Co dělá |
|---|---|
| `desktop/main.mjs` | Electron: najde volný port (od 2567), spustí server, otevře okno, menu Hra |
| `desktop/src/server.ts` | stejný Colyseus server jako online (`server/src/app.ts`) + servíruje sestavenou hru přes express |
| `desktop/scripts/build-client.mjs` | sestaví klienta s `VITE_SAME_HOST=1` – hra se připojí na server, ze kterého se načetla |
| `client/src/net.ts` | adresa serveru: `?server=…` → `VITE_SERVER_URL` → stejný počítač |
| `.github/workflows/desktop.yml` | instalačky pro Mac (dmg, zip), Windows (instalátor, portable exe), Linux (AppImage) |

```bash
npm run desktop        # sestavit a spustit
npm run desktop:dist   # instalačka pro tento systém do desktop/release/
```

## Poznámky
- Colyseus se do serveru nebalí (esbuild `--external`) – sbalený do jednoho souboru ztrácel rezervace míst
  („seat reservation expired“). Je v `dependencies`, electron-builder ho přibalí.
- `productName` v buildu je bez diakritiky (`Sezeru haze jako jerky`) – s „ž“ v názvu pomocných procesů
  Electron na macOS hned po startu spadl. Zobrazovaný název (`CFBundleDisplayName`) diakritiku má.
- Appka není podepsaná placeným certifikátem: macOS ji poprvé otevře přes pravé tlačítko → Otevřít,
  Windows přes „Další informace → Přesto spustit“.
