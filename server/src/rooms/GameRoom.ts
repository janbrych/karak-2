import { Room, type Client } from "colyseus";
import { schema, t } from "@colyseus/schema";
import { MAX_PLAYERS } from "@game/shared";

export const PlayerState = schema({
  name: t.string(),
  connected: t.boolean().default(true),
}, "PlayerState");

export const GameState = schema({
  phase: t.string().default("lobby"),
  players: t.map(PlayerState),
}, "GameState");

export type GameStateType = InstanceType<typeof GameState>;

/** Herní místnost. Zatím jen lobby – herní logika přijde v krocích 2.x a 3.x. */
export class GameRoom extends Room<{ state: GameStateType }> {
  maxClients = MAX_PLAYERS;

  onCreate() {
    this.setState(new GameState());
  }

  onJoin(client: Client, options?: { name?: string }) {
    const name = (options?.name ?? "").trim().slice(0, 20) || `Hráč ${this.clients.length}`;
    const player = new PlayerState();
    player.name = name;
    this.state.players.set(client.sessionId, player);
    console.log(`[room ${this.roomId}] + ${name} (${this.clients.length}/${this.maxClients})`);
  }

  onLeave(client: Client) {
    const player = this.state.players.get(client.sessionId);
    console.log(`[room ${this.roomId}] - ${player?.name}`);
    this.state.players.delete(client.sessionId);
  }
}
