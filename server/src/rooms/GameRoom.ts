import { Room, type Client } from "colyseus";
import { schema, t } from "@colyseus/schema";
import { GameSchema, syncGame } from "../sync.ts";
import {
  HERO_IDS, MAX_PLAYERS, PROTOCOL_VERSION, applyAction, cleanName, legalActions, makeRoomCode, parseAction, startGame,
  startProblem, uniqueName,
  type GameState as Game, type HeroId, type LobbyPlayer,
} from "@game/shared";

export const PlayerState = schema({
  name: t.string(),
  /** Vybraný hrdina ("" = zatím žádný). */
  hero: t.string().default(""),
  connected: t.boolean().default(true),
}, "PlayerState");

export const GameState = schema({
  /** "lobby" → "playing" → "ended" */
  phase: t.string().default("lobby"),
  /** Kód místnosti, který hostitel nadiktuje kamarádům (= roomId). */
  code: t.string(),
  /** sessionId hostitele – jen on spustí hru. */
  host: t.string(),
  players: t.map(PlayerState),
  /** Veřejný stav rozehrané hry (po startu). */
  game: t.ref(GameSchema).optional(),
}, "GameState");

export type GameStateType = InstanceType<typeof GameState>;

export type JoinOptions = { name?: string; protocol?: number };

/** Zprávy, které klient posílá v lobby. */
export type PickHeroMessage = { hero: HeroId | "" };

/** Kódy místností, které právě existují (jeden proces serveru). */
const activeCodes = new Set<string>();

function freshCode(): string {
  for (;;) {
    const code = makeRoomCode();
    if (!activeCodes.has(code)) return code;
  }
}

/**
 * Herní místnost. Hostitel ji založí (`create`), ostatní se připojí kódem (`joinById`).
 * Místnost je soukromá – náhodně do ní nikdo nespadne.
 */
export class GameRoom extends Room<{ state: GameStateType }> {
  maxClients = MAX_PLAYERS;
  /** Ochrana proti zahlcení: víc zpráv za sekundu = odpojení. */
  maxMessagesPerSecond = 30;
  /** Úplný stav hry podle pravidel (shared). Rozhoduje jen server. */
  game: Game | null = null;

  messages = {
    /** Výběr hrdiny. Prázdný řetězec = zrušit výběr. */
    pickHero: (client: Client, msg: PickHeroMessage) => {
      if (this.state.phase !== "lobby") return this.reject(client, "Hra už běží.");
      const hero = msg?.hero ?? "";
      if (hero !== "" && !HERO_IDS.includes(hero)) return this.reject(client, "Neznámý hrdina.");
      const me = this.state.players.get(client.sessionId);
      if (!me) return;
      if (hero !== "") {
        for (const [id, p] of this.state.players) {
          if (id !== client.sessionId && p.hero === hero) return this.reject(client, `${p.name} už má tohoto hrdinu.`);
        }
      }
      me.hero = hero;
    },

    /** Herní akce – viz handleAction. */
    action: (client: Client, raw: unknown) => this.handleAction(client, raw),

    /** Hostitel spustí hru. */
    start: (client: Client) => {
      if (this.state.phase !== "lobby") return this.reject(client, "Hra už běží.");
      if (client.sessionId !== this.state.host) return this.reject(client, "Hru spouští hostitel.");
      const seats: LobbyPlayer[] = [];
      for (const [id, p] of this.state.players) seats.push({ id, name: p.name, hero: p.hero as HeroId });
      const problem = startProblem(seats);
      if (problem) return this.reject(client, problem);

      // kostky a míchání jen na serveru, kryptograficky bezpečná náhoda (krok 3.6)
      const { state } = startGame(seats, 0, { secure: true });
      this.game = state;
      this.state.game = new GameSchema();
      this.sync();
      this.state.phase = "playing";
      this.lock(); // nikdo nový se už nepřipojí
      this.pushLegal();
      console.log(`[${this.roomId}] hra začala: ${seats.map((s) => `${s.name}=${s.hero}`).join(", ")}`);
    },
  };

  /** Po každé změně úplného stavu – přenese veřejnou část klientům. */
  sync() {
    if (this.game && this.state.game) syncGame(this.state.game, this.game);
  }

  /**
   * Akce hráče ve hře (pohyb, průzkum, souboj…). Server ověří tvar zprávy, pak pravidla.
   * Při úspěchu: synchronizace stavu, události pro animace všem, nové povolené akce.
   */
  handleAction(client: Client, raw: unknown) {
    if (!this.game || this.state.phase !== "playing") return this.reject(client, "Hra neběží.");
    const action = parseAction(raw);
    if (!action) return this.reject(client, "Neplatná akce.");
    const result = applyAction(this.game, client.sessionId, action);
    if (!result.ok) return this.reject(client, result.error);
    if (this.game.phase === "ended") this.state.phase = "ended";
    this.sync();
    if (result.events.length) this.broadcast("events", result.events);
    this.pushLegal();
  }

  /** Každému hráči pošle, co teď smí (jen jemu – UI podle toho ukáže tlačítka). */
  pushLegal() {
    if (!this.game) return;
    for (const c of this.clients) c.send("legal", legalActions(this.game, c.sessionId));
  }

  private reject(client: Client, message: string) {
    client.send("error", { message });
  }

  onCreate() {
    const code = freshCode();
    activeCodes.add(code);
    this.roomId = code;
    this.setPrivate(true);
    this.setState(new GameState());
    this.state.code = code;
    console.log(`[${code}] místnost vytvořena`);
  }

  /** Starý klient (jiná verze protokolu) se nepřipojí. Prázdná přezdívka taky ne. */
  onAuth(_client: Client, options?: JoinOptions) {
    if (options?.protocol !== PROTOCOL_VERSION) throw new Error("Máš starou verzi hry – obnov stránku.");
    if (!cleanName(options?.name)) throw new Error("Zadej přezdívku.");
    return true;
  }

  onJoin(client: Client, options?: JoinOptions) {
    const taken = [...this.state.players.values()].map((p) => p.name);
    const player = new PlayerState();
    player.name = uniqueName(cleanName(options?.name), taken);
    this.state.players.set(client.sessionId, player);
    if (!this.state.host) this.state.host = client.sessionId;
    console.log(`[${this.roomId}] + ${player.name} (${this.clients.length}/${this.maxClients})`);
  }

  onLeave(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (this.state.phase === "lobby") {
      this.state.players.delete(client.sessionId); // i jeho hrdina se uvolní
    } else if (player) {
      player.connected = false; // v rozehrané hře zůstává (návrat řeší krok 3.7)
      const gp = this.game?.players[client.sessionId];
      if (gp) { gp.connected = false; this.sync(); }
    }
    // odešel hostitel → hostitelem je ten připojený, kdo je v místnosti nejdéle
    if (this.state.host === client.sessionId) {
      this.state.host = [...this.state.players].find(([, p]) => p.connected)?.[0] ?? "";
    }
    console.log(`[${this.roomId}] - ${player?.name}`);
  }

  onDispose() {
    activeCodes.delete(this.roomId);
    console.log(`[${this.roomId}] místnost zrušena`);
  }
}
