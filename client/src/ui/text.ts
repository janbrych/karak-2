/** České texty pro akce a události – sdílí je panel akcí, log i budoucí 3D UI. */
import {
  CURSES, MONSTERS, PILES, TILES, TREASURES, type Action, type GameEvent, type HexKey, type ItemId, type PublicGame,
} from "@game/shared";


export const itemName = (id: ItemId) => (id === "key" ? "Klíč" : TREASURES[id].name);
const monsterName = (m: string | null) => (m === "queen" ? "Houbová královna" : m ? MONSTERS[m as keyof typeof MONSTERS].name : "?");
const tileName = (g: PublicGame, key: HexKey) => (g.board[key] ? TILES[g.board[key].def].name : key);
const who = (g: PublicGame, id: string) => g.players[id]?.name ?? "?";

export function actionLabel(a: Action, g: PublicGame): string {
  switch (a.type) {
    case "move": return `Jít → ${tileName(g, a.to)} (${a.to})`;
    case "drawPile": return `Táhnout z kupky ${PILES[a.pile].name}`;
    case "chooseTile": {
      const p = g.turn?.pending;
      return p?.kind === "chooseTile" ? `Položit ${TILES[p.cards[a.index].def].name}` : `Vybrat dlaždici ${a.index + 1}`;
    }
    case "placeTile": {
      const p = g.turn?.pending;
      return `Položit ${p?.kind === "placeTile" ? TILES[p.card.def].name : "dlaždici"} sem`;
    }
    case "combatRoll": return a.jiskra ? "Hodit s Ohnivou jiskrou (+3)" : "Hodit kostkami ⚄⚄";
    case "combatReroll": return a.use ? "Použít Přehoz osudu" : "Přijmout výsledek";
    case "shoot": return `Foukačka na ${monsterName(g.board[a.target]?.monster ?? null)}`;
    case "pickUp": return `Sebrat ${itemName(a.item)}${a.replace ? ` (místo ${itemName(a.replace)})` : ""}`;
    case "drop": return `Zahodit ${itemName(a.item)}`;
    case "openChest": return a.lockpick ? "Zkusit paklíč (potřebuješ 6)" : "Otevřít truhlu klíčem";
    case "castSpell": return `Seslat ${itemName(a.spell)}${a.target ? ` → ${a.target}` : ""}`;
    case "burn": return a.target ? `Spálit spory vedle (${a.target})` : "Spálit spory";
    case "rest": return "Odpočinout";
    case "mirraHeal": return `Vyléčit ${who(g, a.target)}`;
    case "offerTrade": return `Nabídnout výměnu ${who(g, a.to)}`;
    case "respondTrade": return a.accept ? "Přijmout výměnu" : "Odmítnout výměnu";
    case "cancelTrade": return "Zrušit nabídku";
    case "endTurn": return "Ukončit tah";
  }
}

export function eventText(e: GameEvent, g: PublicGame): string {
  switch (e.type) {
    case "turnStart": return `Kolo ${e.round}: na tahu ${who(g, e.player)}.`;
    case "move": return `${who(g, e.player)} jde na ${tileName(g, e.to)}.`;
    case "explore": return `${who(g, e.player)} objevil(a): ${TILES[e.tile].name}.`;
    case "monsterAppears": return `Objevila se příšera: ${monsterName(e.monster)}!`;
    case "combat": {
      const res = { win: "výhra", draw: "remíza", loss: "prohra" }[e.result];
      return `Souboj s ${monsterName(e.monster)}: hod ${e.dice[0]}+${e.dice[1]}, útok ${e.attack} vs. ${e.strength} → ${res}.`;
    }
    case "damage": return `${who(g, e.player)} −${e.amount} ❤ (${e.reason}).`;
    case "heal": return `${who(g, e.player)} +${e.amount} ❤.`;
    case "poison": return `${who(g, e.player)} je otráven(a) (${e.total}).`;
    case "curse": return `${who(g, e.player)} má kletbu: ${CURSES[e.curse].name}.`;
    case "fall": return `${who(g, e.player)} padl(a) a probírá se na ${tileName(g, e.respawn)}.`;
    case "item": {
      const verb = { pickup: "sebral(a)", drop: "zahodil(a)", use: "použil(a)", gain: "získal(a)" }[e.action];
      return `${who(g, e.player)} ${verb}: ${itemName(e.item)}.`;
    }
    case "chest": return e.treasure ? `${who(g, e.player)} otevřel(a) truhlu: ${itemName(e.treasure)}.` : `${who(g, e.player)} truhlu neotevřel(a).`;
    case "burn": return `${who(g, e.player)} spálil(a) spory.`;
    case "infect": return `Spory zamořily ${tileName(g, e.pos)}.`;
    case "sporeRoll": return `Konec kola – kostka ${e.die}, Sporoměr ${e.spore}.`;
    case "queenHit": return `${who(g, e.player)} zasáhl(a) královnu! Zbývá ${e.hpLeft}.`;
    case "gameOver": return e.result.kind === "win"
      ? `Konec hry! Vítěz: ${e.result.winners.map((w) => who(g, w)).join(", ")}.`
      : "Konec hry – houba pohltila chrám.";
  }
}
