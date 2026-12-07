import { Room, type Client, type Delayed } from "colyseus";
import { schema, t } from "@colyseus/schema";
import { GameSchema, syncGame } from "../sync.ts";
import {
  EMOTE_COOLDOWN, HERO_IDS, MAX_PLAYERS, PROTOCOL_VERSION, applyAction, cleanName, isEmote, legalActions, makeRoomCode, parseAction, startGame,
  startProblem, uniqueName,
  type Action, type GameEvent, type GameState as Game, type HeroId, type LobbyPlayer,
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

/** Jak dlouho (s) se může odpojený hráč vrátit: v lobby krátce, v rozehrané hře déle. */
export const RECONNECT_LOBBY_S = 30;
export const RECONNECT_GAME_S = 600;

/**
 * Když je odpojený hráč na tahu, server po chvíli odehraje tah za něj (autopilot),
 * aby ostatní nečekali. Výchozí 20 s, testy si zkrátí přes AUTOPILOT_MS.
 */
const autopilotDelay = () => Number(process.env.AUTOPILOT_MS ?? 20_000);

/** Co udělá autopilot: co nejrychleji a nejbezpečněji dokončit tah. */
export function autopilotChoice(acts: Action[]): Action | null {
  const prefer: Array<(a: Action) => boolean> = [
    (a) => a.type === "endTurn",
    (a) => a.type === "respondTrade" && !a.accept,
    (a) => a.type === "cancelTrade",
    (a) => a.type === "combatReroll" && !a.use,
    (a) => a.type === "combatRoll" && !a.jiskra,
    (a) => a.type === "chooseTile" || a.type === "rotateTile",
  ];
  for (const test of prefer) {
    const found = acts.find(test);
    if (found) return found;
  }
  return acts[0] ?? null;
}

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
  maxMessagesPerSecond = Number(process.env.MAX_MSG_PER_S ?? 30);
  /** Úplný stav hry podle pravidel (shared). Rozhoduje jen server. */
  game: Game | null = null;
  private autopilotTimer: Delayed | null = null;
  private lastEmote = new Map<string, number>();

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

    /** Rychlá reakce (emoji) – v lobby i ve hře, všem hráčům; max. 1 za EMOTE_COOLDOWN (vylepšení 6). */
    emote: (client: Client, msg: { emoji?: unknown }) => {
      if (!isEmote(msg?.emoji) || !this.state.players.has(client.sessionId)) return;
      const now = Date.now();
      if (now - (this.lastEmote.get(client.sessionId) ?? 0) < EMOTE_COOLDOWN) return; // spam se tiše zahodí
      this.lastEmote.set(client.sessionId, now);
      this.broadcast("emote", { player: client.sessionId, emoji: msg.emoji });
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
      this.scheduleAutopilot();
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
    this.afterChange(result.events);
  }

  /** Po změně hry: synchronizace, události všem, povolené akce, případně autopilot. */
  private afterChange(events: GameEvent[]) {
    if (!this.game) return;
    if (this.game.phase === "ended") this.state.phase = "ended";
    this.sync();
    // až po změnách stavu: klient má nový stav dřív, než začne animovat události
    if (events.length) this.broadcast("events", events, { afterNextPatch: true });
    this.pushLegal();
    this.scheduleAutopilot();
  }

  /** Kdo teď musí něco udělat (hráč na tahu, nebo adresát nabídky výměny). */
  private waitingFor(): string | null {
    const turn = this.game?.turn;
    if (!turn) return null;
    return turn.trade ? turn.trade.to : turn.player;
  }

  private isConnected(id: string) {
    return this.state.players.get(id)?.connected ?? false;
  }

  /** Čeká se na odpojeného hráče → za chvíli za něj zahraje autopilot. */
  scheduleAutopilot() {
    this.autopilotTimer?.clear();
    this.autopilotTimer = null;
    if (!this.game || this.game.phase !== "playing") return;
    const id = this.waitingFor();
    if (!id || this.isConnected(id)) return;
    this.autopilotTimer = this.clock.setTimeout(() => this.runAutopilot(), autopilotDelay());
  }

  private runAutopilot() {
    this.autopilotTimer = null;
    const events: GameEvent[] = [];
    // max. pár kroků – dokončit rozhodnutí a ukončit tah odpojeného hráče
    for (let i = 0; i < 12 && this.game?.phase === "playing"; i++) {
      const id = this.waitingFor();
      if (!id || this.isConnected(id)) break;
      const choice = autopilotChoice(legalActions(this.game, id));
      if (!choice) break;
      const r = applyAction(this.game, id, choice);
      if (!r.ok) break;
      events.push(...r.events);
      if (choice.type === "endTurn") break; // další hráč dostane vlastní lhůtu
    }
    console.log(`[${this.roomId}] autopilot odehrál tah za odpojeného hráče`);
    this.afterChange(events);
  }

  /** Každému hráči pošle, co teď smí (jen jemu – UI podle toho ukáže tlačítka). */
  pushLegal() {
    if (!this.game) return;
    for (const c of this.clients) c.send("legal", legalActions(this.game, c.sessionId), { afterNextPatch: true });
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

  /** Spojení spadlo (výpadek wifi, obnovení stránky) – místo zůstává, hráč se může vrátit. */
  onDrop(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = false;
    const gp = this.game?.players[client.sessionId];
    if (gp) { gp.connected = false; this.sync(); }
    this.allowReconnection(client, this.state.phase === "lobby" ? RECONNECT_LOBBY_S : RECONNECT_GAME_S);
    this.scheduleAutopilot();
    console.log(`[${this.roomId}] ~ ${player?.name} vypadl, čeká se na návrat`);
  }

  /** Hráč se vrátil – dostane aktuální stav (Schema sama) a své povolené akce. */
  onReconnect(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (player) player.connected = true;
    const gp = this.game?.players[client.sessionId];
    if (gp) { gp.connected = true; this.sync(); }
    if (this.game) client.send("legal", legalActions(this.game, client.sessionId));
    this.scheduleAutopilot();
    console.log(`[${this.roomId}] ↺ ${player?.name} se vrátil`);
  }

  /** Hráč opravdu odešel (tlačítko Odejít, nebo nevrátil se včas). */
  onLeave(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (this.state.phase === "lobby") {
      this.state.players.delete(client.sessionId); // i jeho hrdina se uvolní
    } else if (player) {
      // v rozehrané hře figurka zůstává, tahy za něj odehraje autopilot
      player.connected = false;
      const gp = this.game?.players[client.sessionId];
      if (gp) { gp.connected = false; this.sync(); }
    }
    // odešel hostitel → hostitelem je ten připojený, kdo je v místnosti nejdéle
    if (this.state.host === client.sessionId) {
      this.state.host = [...this.state.players].find(([, p]) => p.connected)?.[0] ?? "";
    }
    this.scheduleAutopilot();
    console.log(`[${this.roomId}] - ${player?.name}`);
  }

  onDispose() {
    activeCodes.delete(this.roomId);
    console.log(`[${this.roomId}] místnost zrušena`);
  }
}
