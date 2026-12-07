import { Room, type Client } from "colyseus";
import { schema, t } from "@colyseus/schema";
import { MAX_PLAYERS, PROTOCOL_VERSION } from "@game/shared";

export const PlayerState = schema({
  name: t.string(),
  connected: t.boolean().default(true),
}, "PlayerState");

export const GameState = schema({
  phase: t.string().default("lobby"),
  players: t.map(PlayerState),
}, "GameState");

export type GameStateType = InstanceType<typeof GameState>;

export type JoinOptions = { name?: string; protocol?: number };

/** Přezdívka: oříznout, max. 20 znaků, bez řídicích znaků. */
export function cleanName(raw: unknown, fallback: string): string {
  const s = typeof raw === "string" ? raw.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20) : "";
  return s || fallback;
}

/** Herní místnost. Zatím jen lobby – kód místnosti, hrdinové a hra přijdou v krocích 3.2–3.5. */
export class GameRoom extends Room<{ state: GameStateType }> {
  maxClients = MAX_PLAYERS;

  onCreate() {
    this.setState(new GameState());
    console.log(`[room ${this.roomId}] vytvořena`);
  }

  /** Starý klient (jiná verze protokolu) se nepřipojí – jinak by si stav rozuměl špatně. */
  onAuth(_client: Client, options?: JoinOptions) {
    if (options?.protocol !== PROTOCOL_VERSION) {
      throw new Error("Máš starou verzi hry – obnov stránku.");
    }
    return true;
  }

  onJoin(client: Client, options?: JoinOptions) {
    const player = new PlayerState();
    player.name = cleanName(options?.name, `Hráč ${this.clients.length}`);
    this.state.players.set(client.sessionId, player);
    console.log(`[room ${this.roomId}] + ${player.name} (${this.clients.length}/${this.maxClients})`);
  }

  onLeave(client: Client) {
    const player = this.state.players.get(client.sessionId);
    console.log(`[room ${this.roomId}] - ${player?.name}`);
    this.state.players.delete(client.sessionId);
  }

  onDispose() {
    console.log(`[room ${this.roomId}] zrušena`);
  }
}
