/**
 * Testovací boti: připojí se do hry kódem jako další hráči, vyberou si volného hrdinu
 * a hrají náhodné povolené tahy. Pro zkoušení multiplayeru bez dalších lidí.
 *
 *   npx tsx tools/bots.ts KOD [počet=2] [ws://localhost:2567]
 */
import { Client, type Room } from "@colyseus/sdk";
import { HERO_IDS, PROTOCOL_VERSION, SERVER_PORT, type Action } from "@game/shared";

const [code, countArg = "2", url = `ws://localhost:${SERVER_PORT}`] = process.argv.slice(2);
if (!code) {
  console.error("Použití: npx tsx tools/bots.ts KOD [počet] [url]");
  process.exit(1);
}
const NAMES = ["Bot Smrž", "Bot Hřib", "Bot Lišák", "Bot Muchomůrka"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type LobbyState = { phase: string; players: { forEach(cb: (p: { hero: string }, id: string) => void): void } };

async function runBot(i: number) {
  const client = new Client(url);
  const room: Room = await client.joinById(code.toUpperCase(), { name: NAMES[i % NAMES.length], protocol: PROTOCOL_VERSION });
  console.log(`${NAMES[i]} připojen (${room.sessionId})`);
  let legal: Action[] = [];
  room.onMessage("legal", (acts: Action[]) => { legal = acts; });
  room.onMessage("events", () => {});
  room.onMessage("error", (m: { message: string }) => console.log(`${NAMES[i]}: ${m.message}`));
  room.onLeave(() => { console.log(`${NAMES[i]} odpojen`); process.exitCode = 0; });

  // vybrat volného hrdinu (s malým zpožděním podle pořadí, ať se boti nepřetahují)
  await sleep(300 + i * 300);
  const pick = () => {
    const s = room.state as LobbyState;
    const taken = new Set<string>();
    let mine = "";
    s.players.forEach((p, id) => { if (p.hero) taken.add(p.hero); if (id === room.sessionId) mine = p.hero; });
    if (s.phase === "lobby" && !mine) {
      const free = HERO_IDS.filter((h) => !taken.has(h));
      if (free.length) room.send("pickHero", { hero: free[Math.floor(Math.random() * free.length)] });
    }
  };
  pick();
  room.onStateChange(() => pick());

  // hrát: když mám povolené akce, po chvilce jednu náhodně vyberu (konec tahu jen občas)
  for (;;) {
    await sleep(700);
    if (!legal.length) continue;
    const playful = legal.filter((a) => a.type !== "endTurn" && a.type !== "drop");
    const pool = playful.length && Math.random() < 0.8 ? playful : legal;
    const a = pool[Math.floor(Math.random() * pool.length)];
    legal = [];
    room.send("action", a);
  }
}

const n = Math.max(1, Math.min(4, Number(countArg) || 2));
for (let i = 0; i < n; i++) runBot(i).catch((e) => { console.error(`${NAMES[i]}: ${e.message ?? e}`); });
