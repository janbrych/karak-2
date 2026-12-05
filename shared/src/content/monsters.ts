export type MonsterId = "bedla" | "oblacek" | "had" | "kostlivec" | "mimik" | "obr" | "matka";

export type MonsterDef = {
  id: MonsterId;
  name: string;
  strength: number;
  count: number;
  fame: number;
  /** Co se stane při prohře hrdiny (místo standardního −1 života). */
  onLoss: "damage1" | "poison" | "damage1Stun" | "damage2";
  /** Co se stane, když příšera padne. */
  onDefeat: "none" | "infectTile" | "dropKey" | "giveTreasure";
  /** Zamořuje sousední dlaždice na konci každého kola, dokud žije. */
  infectsNeighbors: boolean;
  text: string;
};

export const MONSTERS: Record<MonsterId, MonsterDef> = {
  bedla: { id: "bedla", name: "Plíživá bedla", strength: 5, count: 4, fame: 1,
    onLoss: "damage1", onDefeat: "none", infectsNeighbors: false, text: "–" },
  oblacek: { id: "oblacek", name: "Sporový obláček", strength: 6, count: 3, fame: 1,
    onLoss: "poison", onDefeat: "infectTile", infectsNeighbors: false,
    text: "Při prohře jed místo zranění. Po porážce zamoří svou dlaždici." },
  had: { id: "had", name: "Kořenový had", strength: 7, count: 3, fame: 2,
    onLoss: "damage1Stun", onDefeat: "none", infectsNeighbors: false,
    text: "Při prohře −1 život a omráčení." },
  kostlivec: { id: "kostlivec", name: "Plesnivý kostlivec", strength: 8, count: 3, fame: 2,
    onLoss: "damage1", onDefeat: "dropKey", infectsNeighbors: false,
    text: "Po porážce upustí klíč." },
  mimik: { id: "mimik", name: "Lišejníkový mimik", strength: 9, count: 2, fame: 2,
    onLoss: "damage1", onDefeat: "giveTreasure", infectsNeighbors: false,
    text: "Po porážce dá poklad z truhly." },
  obr: { id: "obr", name: "Muchomůrkový obr", strength: 10, count: 2, fame: 3,
    onLoss: "damage2", onDefeat: "none", infectsNeighbors: false,
    text: "Při prohře −2 životy." },
  matka: { id: "matka", name: "Sporová matka", strength: 11, count: 1, fame: 4,
    onLoss: "damage1", onDefeat: "none", infectsNeighbors: true,
    text: "Dokud žije, na konci kola zamoří všechny sousední dlaždice." },
};

export const MONSTER_IDS = Object.keys(MONSTERS) as MonsterId[];

export const QUEEN_NAME = "Houbová královna";
