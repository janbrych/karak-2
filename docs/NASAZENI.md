# Nasazení (větev 7)

Hra má dvě části, každá běží jinde:

```mermaid
flowchart LR
  P[Prohlížeč hráče] -- stáhne hru --> GH[GitHub Pages<br/>client/dist – HTML, JS, modely]
  P -- WebSocket wss:// --> F[Fly.io<br/>herní server Colyseus]
```

| Část | Kde | Proč |
|---|---|---|
| klient (3D hra) | **GitHub Pages** – `https://janbrych.github.io/karak-2/` | jen statické soubory, zdarma, přímo z repozitáře |
| server | **Fly.io** – `wss://sezeru-haze-jako-jerky.fly.dev` | potřebuje běžící Node.js a WebSockety; bez hráčů se uspí |

## Produkční build (krok 7.1)

```bash
npm run build
```

- klient: `client/dist` (~2,9 MB i s modely a portréty),
- server: `server/dist/index.js` – esbuild spojí server a pravidla ze `shared/` do jednoho souboru (72 kB);
  ke spuštění stačí Node a balíčky `colyseus` + `@colyseus/schema`: `npm run start:prod -w server`.

Ověřeno lokálně: produkční server s jen těmito dvěma balíčky odpovídá na `/health`, klient sestavený
s `BASE_PATH=/karak-2/` má správné cesty a adresu serveru z `VITE_SERVER_URL`.

## Co je připravené

| Soubor | Co dělá |
|---|---|
| `Dockerfile` | dvoufázový obraz: sestaví server, do běhu dá jen Node 22 + Colyseus |
| `fly.toml` | aplikace `sezeru-haze-jako-jerky`, region Frankfurt, port 2567, kontrola `/health`, uspávání bez hráčů |
| `.github/workflows/ci.yml` | po každém pushi: typy, všechny testy, produkční build |
| `.github/workflows/deploy.yml` | po pushi do `main`: server na Fly a klient na Pages – **každé zvlášť vypnuté, dokud se nezapne** |

## Co udělá Jan (účty zakládá sám)

1. **Fly.io** – založit účet na fly.io a nainstalovat `flyctl`, pak v kořeni repozitáře:
   ```bash
   fly auth login
   fly launch --no-deploy --copy-config
   fly deploy
   ```
   Kdyby byl název `sezeru-haze-jako-jerky` obsazený, Fly nabídne jiný – pak ho přepsat v `fly.toml`.
   Kontrola: `https://<název>.fly.dev/health` vrátí `{"ok":true,…}`.
2. **Automatické nasazení serveru** – `fly tokens create deploy` a výsledek uložit na GitHubu do
   *Settings → Secrets and variables → Actions → New repository secret* jako `FLY_API_TOKEN`.
3. **GitHub Pages** – *Settings → Pages → Source: GitHub Actions*. Pak v *Settings → Secrets and variables →
   Actions → Variables* přidat `DEPLOY_PAGES` = `true` a `SERVER_URL` = `wss://<název>.fly.dev`.
4. Push do `main` (nebo *Actions → Deploy → Run workflow*) nasadí obojí.
5. **Krok 7.5** – otevřít `https://janbrych.github.io/karak-2/`, založit hru, poslat odkaz kamarádovi.
