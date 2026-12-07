import { Room, type Client } from "colyseus";
import { schema, t } from "@colyseus/schema";
import { MAX_PLAYERS, PROTOCOL_VERSION, cleanName, makeRoomCode, uniqueName } from "@game/shared";

export const PlayerState = schema({
  name: t.string(),
  connected: t.boolean().default(true),
}, "PlayerState");

export const GameState = schema({
  phase: t.string().default("lobby"),
  /** Kód místnosti, který hostitel nadiktuje kamarádům (= roomId). */
  code: t.string(),
  /** sessionId hostitele – jen on spustí hru (krok 3.3). */
  host: t.string(),
  players: t.map(PlayerState),
}, "GameState");

export type GameStateType = InstanceType<typeof GameState>;

export type JoinOptions = { name?: string; protocol?: number };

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
    this.state.players.delete(client.sessionId);
    // odešel hostitel → hostitelem je ten, kdo je v místnosti nejdéle
    if (this.state.host === client.sessionId) this.state.host = this.state.players.keys().next().value ?? "";
    console.log(`[${this.roomId}] - ${player?.name}`);
  }

  onDispose() {
    activeCodes.delete(this.roomId);
    console.log(`[${this.roomId}] místnost zrušena`);
  }
}
