import { Room, type Client, type Delayed } from "colyseus";
import { schema, t } from "@colyseus/schema";
import { GameSchema, syncGame } from "../sync.ts";
import {
  EMOTE_COOLDOWN, HERO_IDS, actorOf, botChoice, MAX_PLAYERS, PROTOCOL_VERSION, applyAction, cleanName, isEmote, legalActions, makeRoomCode, parseAction, startGame,
  startProblem, uniqueName,
  type Action, type GameEvent, type GameState as Game, type HeroId, type LobbyPlayer,
} from "@game/shared";

export const PlayerState = schema({
  name: t.string(),
  /** Vybraný hrdina ("" = zatím žádný). */
  hero: t.string().default(""),
  connected: t.boolean().default(true),
  /** Počítačový hráč (vylepšení 8) – nemá klienta, tahy hraje server. */
  bot: t.boolean().default(false),
}, "PlayerState");

export const GameState = schema({
  /** "lobby" → "playing" → "ended" */
  phase: t.string().default("lobby"),
  /** Kód místnosti, který hostitel nadiktuje kamarádům (= roomId). */
  code: t.string(),
  /** sessionId hostitele – jen on spustí hru. */
  host: t.string(),
  players: t.map(PlayerState),
  /** Za koho (odpojeného) a za jak dlouho zahraje autopilot – klient ukáže odpočet (vylepšení 9). */
  autopilotFor: t.string().default(""),
  autopilotMs: t.number().default(0),
  /** Zvýší se při každém novém odpočtu – klient podle něj začne počítat znovu. */
  autopilotSeq: t.number().default(0),
  /** Hra sám proti počítači – nikdo další se nepřipojí, lobby neukazuje kód. */
  solo: t.boolean().default(false),
  /** Veřejný stav rozehrané hry (po startu). */
  game: t.ref(GameSchema).optional(),
}, "GameState");

export type GameStateType = InstanceType<typeof GameState>;

export type JoinOptions = {
  name?: string;
  protocol?: number;
  /** Hra sám proti počítači: kolik počítačových hráčů přidat hned (1–4); místnost se zamkne. */
  solo?: number;
};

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

/** Prodleva mezi akcemi počítačového hráče (ať lidé stihnou sledovat animace). */
const botDelay = () => Number(process.env.BOT_MS ?? 900);
/** Jména počítačových hráčů. */
export const BOT_NAMES = ["Počítač Smrž", "Počítač Hřib", "Počítač Lišák", "Počítač Bedla"];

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
  private botCount = 0;
  /** Kolik akcí udělal bot v jednom kuse – pojistka proti zacyklení. */
  private botSteps = 0;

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
          if (id === client.sessionId || p.hero !== hero) continue;
          if (!p.bot) return this.reject(client, `${p.name} už má tohoto hrdinu.`);
          // hrdinu má počítač → ustoupí a vezme si jiného volného
          const taken = new Set([...this.state.players.values()].map((x) => x.hero).concat(hero));
          const other = HERO_IDS.find((h) => !taken.has(h));
          if (!other) return this.reject(client, `${p.name} už má tohoto hrdinu.`);
          p.hero = other;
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

    /** Hostitel přidá počítačového hráče s prvním volným hrdinou (vylepšení 8). */
    addBot: (client: Client) => {
      if (this.state.phase !== "lobby") return this.reject(client, "Hra už běží.");
      if (client.sessionId !== this.state.host) return this.reject(client, "Počítač přidává hostitel.");
      const problem = this.spawnBot();
      if (problem) this.reject(client, problem);
    },

    /** Hostitel odebere počítačového hráče. */
    removeBot: (client: Client, msg: { id?: unknown }) => {
      if (this.state.phase !== "lobby" || client.sessionId !== this.state.host) return;
      const id = typeof msg?.id === "string" ? msg.id : "";
      if (this.state.players.get(id)?.bot) this.state.players.delete(id);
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

  private isBot(id: string) {
    return this.state.players.get(id)?.bot ?? false;
  }

  /** Čeká se na odpojeného hráče → za chvíli za něj zahraje autopilot. Na tahu je bot → zahraje on. */
  scheduleAutopilot() {
    this.autopilotTimer?.clear();
    this.autopilotTimer = null;
    this.state.autopilotFor = "";
    if (!this.game || this.game.phase !== "playing") return;
    const id = this.waitingFor();
    if (!id) return;
    if (this.isBot(id)) {
      this.autopilotTimer = this.clock.setTimeout(() => this.runBot(id), botDelay());
      return;
    }
    if (this.isConnected(id)) return;
    this.autopilotTimer = this.clock.setTimeout(() => this.runAutopilot(), autopilotDelay());
    this.state.autopilotFor = id;
    this.state.autopilotMs = autopilotDelay();
    this.state.autopilotSeq++;
  }

  /** Jedna akce počítačového hráče; po ní `afterChange` naplánuje další. */
  private runBot(id: string) {
    this.autopilotTimer = null;
    if (!this.game || this.game.phase !== "playing" || actorOf(this.game) !== id) return;
    const before = this.game.turn?.player;
    // pojistka: bot, který dlouho neukončí tah, ho ukončí
    const choice = ++this.botSteps > 40 ? autopilotChoice(legalActions(this.game, id)) : botChoice(this.game, id);
    const r = choice ? applyAction(this.game, id, choice) : null;
    if (!r?.ok) {
      console.log(`[${this.roomId}] bot ${id} nemá tah (${r ? r.error : "žádná akce"})`);
      return;
    }
    if (this.game.turn?.player !== before) this.botSteps = 0;
    this.afterChange(r.events);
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

  /** Přidá počítačového hráče s prvním volným hrdinou; vrátí důvod, proč to nejde, nebo null. */
  private spawnBot(): string | null {
    if (this.state.players.size >= MAX_PLAYERS) return "Hra je plná.";
    const taken = new Set([...this.state.players.values()].map((p) => p.hero));
    const hero = HERO_IDS.find((h) => !taken.has(h));
    if (!hero) return "Není volný hrdina.";
    const bot = new PlayerState();
    const names = [...this.state.players.values()].map((p) => p.name);
    bot.name = uniqueName(BOT_NAMES.find((n) => !names.includes(n)) ?? BOT_NAMES[0], names);
    bot.hero = hero;
    bot.bot = true;
    this.state.players.set(`bot-${++this.botCount}`, bot);
    return null;
  }

  private reject(client: Client, message: string) {
    client.send("error", { message });
  }

  /** Kolik počítačů přidat, až přijde hostitel (hra sám proti počítači). */
  private soloBots = 0;

  onCreate(options?: JoinOptions) {
    const solo = Math.floor(Number(options?.solo));
    if (solo >= 1 && solo < MAX_PLAYERS) this.soloBots = solo;
    const code = freshCode();
    activeCodes.add(code);
    this.roomId = code;
    this.setPrivate(true);
    this.setState(new GameState());
    this.state.code = code;
    this.state.solo = this.soloBots > 0;
    console.log(`[${code}] místnost vytvořena`);
  }

  /** Starý klient (jiná verze protokolu) se nepřipojí. Prázdná přezdívka taky ne. */
  onAuth(_client: Client, options?: JoinOptions) {
    if (options?.protocol !== PROTOCOL_VERSION) throw new Error("Máš starou verzi hry – obnov stránku.");
    if (!cleanName(options?.name)) throw new Error("Zadej přezdívku.");
    if (this.state.players.size >= MAX_PLAYERS) throw new Error("Hra je plná.");
    return true;
  }

  onJoin(client: Client, options?: JoinOptions) {
    const taken = [...this.state.players.values()].map((p) => p.name);
    const player = new PlayerState();
    player.name = uniqueName(cleanName(options?.name), taken);
    this.state.players.set(client.sessionId, player);
    if (!this.state.host) {
      this.state.host = client.sessionId;
      if (this.soloBots) {
        for (let i = 0; i < this.soloBots; i++) this.spawnBot();
        this.lock(); // sám proti počítači – kód nikomu nedává, nikdo se nepřipojí
      }
    }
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
      this.state.host = [...this.state.players].find(([, p]) => p.connected && !p.bot)?.[0] ?? "";
    }
    this.scheduleAutopilot();
    console.log(`[${this.roomId}] - ${player?.name}`);
  }

  onDispose() {
    activeCodes.delete(this.roomId);
    console.log(`[${this.roomId}] místnost zrušena`);
  }
}
