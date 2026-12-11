/** České texty pro akce a události – sdílí je panel akcí, log i kostky. */
import {
  BUILDINGS, ITEMS, LOOT_NAMES, MONSTERS, QUEEN_NAME, RESOURCES, RES_IDS, TILES, UNITS, costText, type Action, type Cost,
  type GameEvent, type HexKey, type ItemId, type LootId, type PublicGame,
} from "@game/shared";

const ARROWS = ["↑", "↗", "↘", "↓", "↙", "↖"];

export const itemName = (id: ItemId) => ITEMS[id].name;
export const lootText = (l: LootId) => (l in ITEMS ? `${ITEMS[l as ItemId].icon} ${ITEMS[l as ItemId].name}` : `${LOOT_NAMES[l as keyof typeof LOOT_NAMES].icon} ${LOOT_NAMES[l as keyof typeof LOOT_NAMES].name}`);
const tileName = (g: PublicGame, key: HexKey) => (g.board[key] ? TILES[g.board[key].def].name : key);
const who = (g: PublicGame, id: string) => g.players[id]?.name ?? "?";
/** „🍄2 🪵1“ – jen nenulové suroviny. */
export const resText = (c: Cost) => RES_IDS.filter((r) => c[r] > 0).map((r) => `${RESOURCES[r].icon}${c[r]}`).join(" ") || "nic";

export function actionLabel(a: Action, g: PublicGame): string {
  switch (a.type) {
    case "move": {
      const t = g.board[a.to];
      return t?.armies.length || g.queen.pos === a.to ? `Zaútočit → ${tileName(g, a.to)}` : `Jít → ${tileName(g, a.to)}`;
    }
    case "explore": return `Prozkoumat ${ARROWS[a.edge]}`;
    case "rotateTile": return `Natočit dílek ${"↻".repeat(a.rotation) || "0"}`;
    case "combatRoll": return a.use.length ? `Do boje (hrdina + ${a.use.length} ${a.use.length === 1 ? "oddíl" : a.use.length < 5 ? "oddíly" : "oddílů"})` : "Do boje (jen hrdina)";
    case "combatThrow": return a.all ? "Hodit zbytek naráz" : "🎲 Hodit další kostkou";
    case "combatSpell": return "🔥 Seslat Ohnivou jiskru";
    case "combatReroll": return "↻ Přehodit kostky oddílů";
    case "combatFinish": return "Vyhodnotit bitvu";
    case "heal": return "❤ Léčit se";
    case "cure": return "✚ Vyléčit mor a odpočinout";
    case "gather": {
      const t = g.turn ? g.board[g.players[g.turn.player]?.pos] : undefined;
      const res = t ? TILES[t.def].res : {};
      const icons = Object.entries(res).map(([r, n]) => RESOURCES[r as keyof typeof RESOURCES].icon.repeat(n)).join("");
      return `⛏ Sběr ${icons}`;
    }
    case "city": return "🏰 Založit město (🪵2)";
    case "build": return `${BUILDINGS[a.building].icon} ${BUILDINGS[a.building].name} (${costText(BUILDINGS[a.building].cost)})`;
    case "train": {
      const u = UNITS[a.unit];
      return `${u.icon} ${u.name} (${u.pay ? RESOURCES[u.pay].icon + "1" : "zdarma"})`;
    }
    case "dismiss": return `Propustit ${UNITS[a.unit].name}`;
    case "pickUp": return `Sebrat ${itemName(a.item)}${a.replace ? ` (místo ${itemName(a.replace)})` : ""}`;
    case "steal": return `🖐 Sebrat 2 suroviny: ${who(g, a.target)}`;
    case "endTurn": return "Ukončit tah";
  }
}

export function eventText(e: GameEvent, g: PublicGame): string {
  switch (e.type) {
    case "turnStart": return `Kolo ${e.round}: na tahu ${who(g, e.player)}.`;
    case "move": return `${who(g, e.player)} jde na ${tileName(g, e.to)}.`;
    case "explore": return `${who(g, e.player)} objevil(a): ${TILES[e.tile].name}.`;
    case "armies": return `Vylezly příšery: ${e.tokens.map((t) => `${MONSTERS[t.m].name} (${MONSTERS[t.m].strength})`).join(" a ")}!`;
    case "combat": {
      const swords = e.dice.reduce((s, d) => s + d.s, 0);
      const skulls = e.dice.reduce((s, d) => s + d.k, 0);
      return `${e.boss ? "Bitva s královnou" : "Bitva"}: ⚔${swords} lebek ${skulls}, útok ${e.attack} vs. ${e.strength} → ${e.result === "win" ? "výhra" : "prohra"}.`;
    }
    case "loot": return e.monster === "queen"
      ? `${who(g, e.player)} získal(a) Královský jantar (4,5 bodu)!`
      : `${who(g, e.player)} bere kořist: ${lootText(e.loot)}${e.dropped ? " (nevešla se, leží na zemi)" : ""}.`;
    case "guardDown": return `${who(g, e.player)} skolil(a) stráž královny – zbývá ${e.left}.`;
    case "damage": return `${who(g, e.player)} −${e.amount} ❤.`;
    case "heal": return `${who(g, e.player)} +${e.amount} ❤.`;
    case "out": return `${who(g, e.player)} padl(a) do bezvědomí – příští tah vynechá.`;
    case "wake": return `${who(g, e.player)} se probral(a).`;
    case "gather": return `${who(g, e.player)} nasbíral(a) ${resText(e.got)}.`;
    case "city": return `${who(g, e.player)} založil(a) město na ${tileName(g, e.pos)}.`;
    case "build": return `${who(g, e.player)} postavil(a) ${BUILDINGS[e.building].name}.`;
    case "train": return `${who(g, e.player)} najal(a): ${UNITS[e.unit].name}.`;
    case "dismiss": return `${who(g, e.player)} propustil(a): ${UNITS[e.unit].name}.`;
    case "item": {
      const verb = { pickup: "sebral(a)", drop: "odložil(a)", use: "použil(a)" }[e.action];
      return `${who(g, e.player)} ${verb}: ${itemName(e.item)}.`;
    }
    case "steal": return `${who(g, e.player)} sebral(a) ${who(g, e.from)} ${resText(e.got)}.`;
    case "plague": return `Dvojitá lebka! Bída: ${who(g, e.target)} přišel/přišla o ${resText(e.lost)}${e.city ? " a jeho/její město má mor" : ""}.`;
    case "cure": return `${who(g, e.player)} se zotavil(a) v Bráně.`;
    case "gameOver": return `Konec hry! Vítěz: ${e.result.winners.map((w) => who(g, w)).join(", ")}.`;
  }
}

export { QUEEN_NAME };
