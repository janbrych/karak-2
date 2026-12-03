#!/usr/bin/env python3
"""Balanční simulátor pravidel (krok 1.10).

Odehraje tisíce her s jednoduchými boty a vypíše statistiky:
procento proher na Sporoměr, délku hry, úspěšnost hrdinů, pády, zaseknutí mapy.

Použití:  python3 tools/balance_sim.py [počet_her] [seed]
Všechna čísla pravidel jsou v CONFIG – měň je tam a spusť znovu.
"""
import random
import sys
from collections import Counter, defaultdict
from math import ceil

# ---------------------------------------------------------------- konfigurace
CONFIG = {
    "ab_per_turn": 3,
    "ab_two_players": 4,           # AB na tah při hře 2 hráčů
    "spore_max": 12,
    "spore_burst_min": 6,          # hod k6 >= tohle -> Sporoměr +1
    "spore_per_infected": 5,       # za každé N zamořených dlaždic Sporoměr +1 za kolo
    "queen": {"str": 10, "hp": 3, "hit_fame": 2, "last_fame": 5, "weaken": 1},
    "deck_by_players": {2: 24, 3: 30, 4: 38, 5: 44},
    "max_poison": 3,
    "sedka_lock": 6,               # Šedka otevře truhlu bez klíče na k6 >= tohle
    "max_rounds": 60,
    "burn_fame_min_spore": 0,      # sláva za spálení jen když Sporoměr >= tohle
}

HEROES = {
    "Mirra":   {"hp": 6, "str": 0},
    "Borek":   {"hp": 7, "str": 0},
    "Vesna":   {"hp": 5, "str": 0},
    "Kamenec": {"hp": 7, "str": 0},
    "Zar":     {"hp": 6, "str": 0},
    "Sedka":   {"hp": 5, "str": 0},
}

# name: (síla, počet, sláva)
MONSTERS = {
    "bedla":     (5, 4, 1),
    "oblacek":   (6, 3, 1),
    "had":       (7, 3, 2),
    "kostlivec": (8, 3, 2),
    "mimik":     (9, 2, 2),
    "obr":       (10, 2, 3),
    "matka":     (11, 1, 4),
}

# poklady: (typ, jméno, hodnota, počet)
TREASURES = [
    ("weapon", "srp", 1, 4), ("weapon", "palcat", 2, 3),
    ("weapon", "kopi", 2, 2), ("weapon", "sekera", 3, 2),
    ("spell", "jiskra", 3, 3), ("spell", "pyl", 3, 3), ("spell", "prehoz", 0, 2),
    ("spell", "skok", 0, 2), ("spell", "vitr", 0, 2),
    ("relic", "amulet", 2, 3), ("relic", "krystal", 3, 2),
    ("relic", "lampa", 3, 2), ("relic", "koruna", 5, 1),
]

# dlaždice: (typ, počet, [vzory průchodů], symbol)
TILES = [
    ("chodba", 8, [(0, 3), (0, 2)], None),
    ("rozcesti", 6, [(0, 2, 4), (0, 1, 3)], None),
    ("sin", 3, [(0, 1, 3, 4), (0, 2, 3, 5)], None),
    ("doupe", 14, [(0, 3), (0, 2), (0, 2, 4)], "monster"),
    ("pokladnice", 7, [(0,), (0, 3)], "chest"),
    ("straznice", 5, [(0, 3), (0, 2)], "key"),
    ("svatyne", 4, [(0, 2, 4)], "shrine"),
    ("koren", 3, [(0, 3)], "portal"),
    ("zamoreny", 4, [(0, 2, 4), (0, 1, 3)], "infected"),
]
REMOVABLE = ("chodba", "rozcesti", "sin", "doupe", "pokladnice", "straznice", "zamoreny")

# hex, plochý vrch, axiální souřadnice; hrany 0..5 = 1..6 po směru hodin, 0 = nahoře
DIRS = [(0, -1), (1, -1), (1, 0), (0, 1), (-1, 1), (-1, 0)]


def nb(pos, d):
    return (pos[0] + DIRS[d][0], pos[1] + DIRS[d][1])


def roll2(rng):
    return rng.randint(1, 6), rng.randint(1, 6)


def p_win(bonus, strength):
    """Pravděpodobnost výhry 2k6 + bonus > síla (dvě 6 výhra, dvě 1 prohra)."""
    w = 0
    for a in range(1, 7):
        for b in range(1, 7):
            if a == b == 6:
                w += 1
            elif a == b == 1:
                continue
            elif a + b + bonus > strength:
                w += 1
    return w / 36


# ---------------------------------------------------------------- stav hry
class Tile:
    def __init__(self, kind, pattern, symbol):
        self.kind = kind
        self.pattern = pattern
        self.symbol = symbol
        self.open = set()
        self.monster = None
        self.chest = False
        self.items = []          # ("key",) nebo poklad tuple
        self.infected = False

    @property
    def safe(self):
        return self.kind in ("brana", "svatyne")


class Player:
    def __init__(self, name):
        self.name = name
        h = HEROES[name]
        self.max_hp = h["hp"]
        self.hp = h["hp"]
        self.str = h["str"]
        self.pos = (0, 0)
        self.weapons = []
        self.spells = []
        self.key = False
        self.poison = 0
        self.curse = None
        self.stunned = False
        self.fame = Counter()
        self.falls = 0
        self.kills = 0
        if name == "Mirra":   # začíná s Léčivým pylem
            self.spells.append(("spell", "pyl", 3, 0))

    @property
    def total_fame(self):
        return sum(self.fame.values())

    def bonus(self, queen=False):
        w = sum((4 if (queen and n == "kopi") else v) for (_, n, v, _) in self.weapons)
        return self.str + w - self.poison


class Game:
    def __init__(self, heroes, rng, cfg=CONFIG):
        self.rng = rng
        self.cfg = cfg
        self.players = [Player(h) for h in heroes]
        self.board = {}
        start = Tile("brana", tuple(range(6)), None)
        start.open = set(range(6))
        self.board[(0, 0)] = start
        self.spore = 0
        self.queen_hp = cfg["queen"]["hp"]
        self.queen_pos = None
        self.queen_round = None
        self.round = 0
        self.result = None
        self.stuck = False
        self.burned_total = 0
        self._build_bags(len(heroes))

    # ---- příprava
    def _build_bags(self, n):
        rng = self.rng
        deck = []
        for kind, cnt, pats, sym in TILES:
            for i in range(cnt):
                deck.append((kind, pats[i % len(pats)], sym))
        target = self.cfg["deck_by_players"][n]
        while len(deck) > target:
            removable = [i for i, t in enumerate(deck) if t[0] in REMOVABLE]
            deck.pop(rng.choice(removable))
        rng.shuffle(deck)
        heart = ("srdce", (0,), "queen")
        third = max(1, len(deck) // 3)
        pos = len(deck) - rng.randint(0, third)
        deck.insert(pos, heart)
        self.deck = deck
        self.monsters = [m for m, (_, c, _) in MONSTERS.items() for _ in range(c)]
        rng.shuffle(self.monsters)
        self.treasures = [(t, n, v, 0) for (t, n, v, c) in TREASURES for _ in range(c)]
        rng.shuffle(self.treasures)

    # ---- mapa
    def connected(self, a, d):
        b = nb(a, d)
        ta, tb = self.board.get(a), self.board.get(b)
        return ta and tb and d in ta.open and (d + 3) % 6 in tb.open

    def neighbors(self, pos):
        out = []
        for d in range(6):
            if self.connected(pos, d):
                out.append(nb(pos, d))
        t = self.board[pos]
        if t.kind == "koren":
            out += [p for p, x in self.board.items() if x.kind == "koren" and p != pos]
        return out

    def frontier_dirs(self, pos):
        t = self.board[pos]
        return [d for d in t.open if nb(pos, d) not in self.board]

    def any_frontier(self):
        return any(self.frontier_dirs(p) for p in self.board)

    def infected_count(self):
        return sum(1 for t in self.board.values() if t.infected)

    def add_spore(self, n=1):
        self.spore += n
        if self.spore >= self.cfg["spore_max"] and self.result is None:
            self.result = "loss"

    def infect(self, pos):
        t = self.board.get(pos)
        if t and not t.safe:
            t.infected = True

    def place(self, pos, entry_edge, tile_def):
        kind, pattern, sym = tile_def
        t = Tile(kind, pattern, sym)
        best, best_score = [], -1
        for rot in range(6):
            opens = {(e + rot) % 6 for e in pattern}
            if entry_edge not in opens:
                continue
            score = sum(1 for d in opens if nb(pos, d) not in self.board)
            if score > best_score:
                best, best_score = [opens], score
            elif score == best_score:
                best.append(opens)
        t.open = self.rng.choice(best)
        self.board[pos] = t
        if sym == "monster" and self.monsters:
            t.monster = self.monsters.pop()
        elif sym == "chest":
            t.chest = True
        elif sym == "key":
            t.items.append(("key",))
        elif sym == "infected":
            t.infected = True
        elif sym == "queen":
            t.monster = "queen"
            self.queen_pos = pos
            self.queen_round = self.round
        return t

    # ---- hrdina
    def poison(self, p):
        if p.poison >= self.cfg["max_poison"]:
            p.curse = self.rng.choice(["roots", "hands", "mist"])
        else:
            p.poison += 1

    def damage(self, p, n):
        p.hp -= n
        if p.hp <= 0:
            self.fall(p)

    def fall(self, p):
        t = self.board[p.pos]
        t.items += [s for s in p.spells]
        if p.key:
            t.items.append(("key",))
        p.spells, p.key = [], False
        dist = self.bfs(p.pos, through_monsters=True)[0]
        safes = [q for q, x in self.board.items() if x.safe and q in dist]
        p.pos = min(safes, key=lambda q: dist[q]) if safes else (0, 0)
        p.hp = ceil(p.max_hp / 2)
        p.poison, p.curse = 0, None
        p.stunned = True
        p.falls += 1
        self.add_spore(1)

    def heal(self, p, n):
        p.hp = min(p.max_hp, p.hp + n)

    def burn(self, p, pos, burned_flag):
        self.board[pos].infected = False
        self.spore = max(0, self.spore - 1)
        self.burned_total += 1
        if not burned_flag[0] and self.spore + 1 >= self.cfg["burn_fame_min_spore"]:
            p.fame["spory"] += 1
            burned_flag[0] = True

    def gain_treasure(self, p):
        if not self.treasures:
            return
        tr = self.treasures.pop()
        self.take_item(p, tr)

    def take_item(self, p, it):
        if it[0] == "key":
            if p.key:
                return False
            p.key = True
            return True
        typ = it[0]
        if typ == "relic":
            p.fame["relikvie"] += it[2]
            p.fame["_relic_count"] += 0
            p.relics = getattr(p, "relics", 0) + 1
            return True
        if typ == "weapon":
            if len(p.weapons) >= 2:
                worst = min(p.weapons, key=lambda w: w[2])
                if it[2] <= worst[2]:
                    return False
                p.weapons.remove(worst)
                self.board[p.pos].items.append(worst)
            p.weapons.append(it)
            return True
        if typ == "spell":
            if len(p.spells) < 2:
                p.spells.append(it)
                return True
            return False
        return False

    def has_spell(self, p, name):
        if p.curse == "hands":
            return None
        for s in p.spells:
            if s[1] == name:
                return s
        return None

    def use_spell(self, p, s):
        p.spells.remove(s)

    # ---- souboj
    def queen_str(self):
        q = self.cfg["queen"]
        return q["str"] - q["weaken"] * (q["hp"] - self.queen_hp)

    def fight(self, p, pos, came_from, ranged=False):
        t = self.board[pos]
        m = t.monster
        queen = m == "queen"
        strength = self.queen_str() if queen else MONSTERS[m][0]
        bonus = p.bonus(queen=queen)
        jiskra = self.has_spell(p, "jiskra")
        if jiskra and p_win(bonus, strength) < 0.6 and p_win(bonus + 3, strength) >= 0.4:
            self.use_spell(p, jiskra)
            bonus += 3
        a, b = roll2(self.rng)
        win = self._outcome(a, b, bonus, strength)
        if win != 1:
            pre = self.has_spell(p, "prehoz")
            if pre:
                self.use_spell(p, pre)
                a, b = roll2(self.rng)
                win = self._outcome(a, b, bonus, strength)
        if win == 1:
            p.kills += 1
            if queen:
                self.queen_hp -= 1
                if self.queen_hp <= 0:
                    p.fame["kralovna"] += self.cfg["queen"]["last_fame"]
                    self.result = "win"
                else:
                    p.fame["kralovna"] += self.cfg["queen"]["hit_fame"]
                    for d in range(6):
                        if self.connected(pos, d):
                            self.infect(nb(pos, d))
                if not ranged and self.result is None:
                    p.pos = came_from
                return
            p.fame["trofeje"] += MONSTERS[m][2]
            t.monster = None
            if m == "oblacek":
                self.infect(pos)
            elif m == "kostlivec":
                t.items.append(("key",))
            elif m == "mimik":
                self.gain_treasure(p)
            if not ranged:
                p.pos = pos
                if p.weapons and p.weapons[0][1] == "sekera" or any(w[1] == "sekera" for w in p.weapons):
                    if t.infected:
                        self.burn(p, pos, [True])
            return
        if not ranged:
            p.pos = came_from
        if win == 0 or ranged and p.name == "Vesna":
            return
        if queen:
            self.damage(p, 2)
            self.add_spore(1)
        elif m == "oblacek":
            self.poison(p)
        elif m == "obr":
            self.damage(p, 2)
        elif m == "had":
            self.damage(p, 1)
            p.stunned = True
        else:
            self.damage(p, 1)

    @staticmethod
    def _outcome(a, b, bonus, strength):
        if a == b == 6:
            return 1
        if a == b == 1:
            return -1
        s = a + b + bonus
        return 1 if s > strength else (0 if s == strength else -1)

    # ---- hledání cesty
    def bfs(self, start, through_monsters=False, sedka=False, move_cost=1):
        dist, parent = {start: 0}, {start: None}
        queue = [start]
        while queue:
            cur = queue.pop(0)
            if cur != start and self.board[cur].monster and not (through_monsters or sedka):
                continue  # dlaždice s příšerou je cíl, ne průchod
            for n in self.neighbors(cur):
                if n not in dist:
                    dist[n] = dist[cur] + move_cost
                    parent[n] = cur
                    queue.append(n)
        return dist, parent

    def path_to(self, parent, target):
        path = []
        while target is not None:
            path.append(target)
            target = parent[target]
        return path[::-1]

    # ---- tah bota
    def take_turn(self, p):
        rng = self.rng
        if p.poison and rng.randint(1, 6) <= 2:
            self.damage(p, 1)
            if self.result:
                return
        if p.stunned:
            p.stunned = False
            return
        ab = self.cfg["ab_two_players"] if len(self.players) == 2 else self.cfg["ab_per_turn"]
        burned_flag = [False]
        picked = [False]
        explored = False
        guard = 0
        while ab > 0 and self.result is None:
            guard += 1
            if guard > 25:
                break
            t = self.board[p.pos]
            # sebrat předměty zdarma
            for it in list(t.items):
                if self.take_item(p, it):
                    t.items.remove(it)
            # nízké životy
            pyl = self.has_spell(p, "pyl")
            if p.hp <= 2 and pyl:
                self.use_spell(p, pyl)
                self.heal(p, 3)
                p.poison, p.curse = 0, None
                continue
            if (p.hp <= 2 or (p.curse and t.kind == "svatyne")) and ab >= 2:
                self.rest(p)
                ab -= 2
                continue
            # spory
            burn_cost = 1 if p.name == "Zar" else 2
            vitr = self.has_spell(p, "vitr")
            if vitr and self.spore >= 8:
                self.use_spell(p, vitr)
                for q in [p.pos] + [nb(p.pos, d) for d in range(6)]:
                    if q in self.board and self.board[q].infected:
                        self.burn(p, q, burned_flag)
                continue
            if t.infected and ab >= burn_cost and (self.spore >= 5 or p.name in ("Zar", "Borek") or not burned_flag[0]):
                self.burn(p, p.pos, burned_flag)
                ab -= burn_cost
                continue
            if p.name == "Zar" and ab >= 1:
                adj = [q for q in self.neighbors(p.pos) if self.board[q].infected]
                if adj and (self.spore >= 4 or not burned_flag[0]):
                    self.burn(p, adj[0], burned_flag)
                    ab -= 1
                    continue
            # truhla
            if t.chest and ab >= 1 and (p.key or (p.name == "Sedka" and not picked[0])):
                ab -= 1
                if p.key:
                    p.key = False
                    ok = True
                else:
                    picked[0] = True   # paklíč max 1x za tah
                    ok = rng.randint(1, 6) >= self.cfg["sedka_lock"]
                if ok:
                    t.chest = False
                    p.fame["truhly"] += 1
                    self.gain_treasure(p)
                continue
            # cíl
            act = self.choose_goal(p, ab, explored)
            if act is None:
                if p.hp < p.max_hp and ab >= 2:
                    self.rest(p)
                break
            kind, path, extra = act
            cost = 2 if p.curse == "roots" else 1
            # projdi cestu (bez posledního kroku do příšery/neznáma)
            if len(path) > 1 and ab < cost:
                break
            for step in path[1:]:
                if ab < cost:
                    break
                prev = p.pos
                tt = self.board[step]
                if tt.monster and not (p.name == "Sedka" and step != path[-1]):
                    ab -= cost
                    self.fight(p, step, prev)
                    return
                p.pos = step
                ab -= cost
            if kind == "explore" and ab >= cost and p.pos == path[-1]:
                self.explore(p, extra)
                ab -= cost
                explored = True
                if self.board[p.pos].monster and p.pos != (0, 0):
                    return  # souboj proběhl uvnitř explore
                continue
            if kind == "ranged" and ab >= 1 and p.pos == path[-1]:
                ab -= 1
                self.fight(p, extra, p.pos, ranged=True)
                return
            if kind in ("explore", "ranged") and p.pos != path[-1]:
                break
        if self.result is None:
            t = self.board[p.pos]
            if t.infected and p.name != "Borek":
                self.poison(p)

    def rest(self, p):
        t = self.board[p.pos]
        extra = 1 if p.name == "Mirra" else 0
        if t.kind == "svatyne":
            self.heal(p, 2 + extra)
            p.poison, p.curse = 0, None
        else:
            self.heal(p, 1 + extra)
            p.poison = max(0, p.poison - 1)

    def explore(self, p, d):
        target = nb(p.pos, d)
        if not self.deck:
            return
        tile = self.deck.pop(0)
        if p.name == "Kamenec" and self.deck:
            other = self.deck.pop(0)
            pref = {"chest": 3, "key": 2 if not p.key else 0, "shrine": 1}
            a, b = tile, other
            if a[0] == "srdce" and p.bonus(True) < 4:
                tile, back = b, a
            elif b[0] == "srdce" and p.bonus(True) >= 4:
                tile, back = b, a
            else:
                tile, back = (a, b) if pref.get(a[2], 0) >= pref.get(b[2], 0) else (b, a)
            self.deck.append(back)
        came_from = p.pos
        t = self.place(target, (d + 3) % 6, tile)
        if t.monster:
            self.fight(p, target, came_from)
        else:
            p.pos = target
            for it in list(t.items):
                if self.take_item(p, it):
                    t.items.remove(it)

    def choose_goal(self, p, ab, explored):
        cost = 2 if p.curse == "roots" else 1
        dist, parent = self.bfs(p.pos, sedka=(p.name == "Sedka"), move_cost=cost)
        late = self.spore >= 9 or not self.deck
        best, best_score = None, 0
        for pos, dd in dist.items():
            t = self.board[pos]
            cands = []
            if t.monster and pos != p.pos:
                queen = t.monster == "queen"
                strength = self.queen_str() if queen else MONSTERS[t.monster][0]
                bonus = p.bonus(queen) + (3 if self.has_spell(p, "jiskra") else 0)
                pw = p_win(bonus, strength)
                fame = 3 if queen else MONSTERS[t.monster][2]
                threshold = 0.25 if queen else 0.45
                if p.hp <= 2:
                    threshold = 0.9
                if pw >= threshold or (queen and late):
                    cands.append(("fight", pw * fame * 1.4 + (4 if queen else 0), None))
            if pos == p.pos:
                pass
            if t.chest and (p.key or p.name == "Sedka") and pos != p.pos:
                cands.append(("goto", 2.5, None))
            if any(i[0] == "key" for i in t.items) and not p.key:
                cands.append(("goto", 1.5, None))
            if any(i[0] != "key" for i in t.items):
                cands.append(("goto", 1.2, None))
            if t.infected and self.spore >= 6 and pos != p.pos and not t.monster:
                cands.append(("goto", 1.6, None))
            if t.kind == "svatyne" and p.hp <= p.max_hp // 2 and pos != p.pos:
                cands.append(("goto", 1.4, None))
            if not explored and p.curse != "mist" and not t.monster and self.deck:
                for d in self.frontier_dirs(pos):
                    cands.append(("explore", 1.3, d))
            if p.name == "Vesna" and not t.monster:
                for n in self.neighbors(pos):
                    m = self.board[n].monster
                    if m:
                        queen = m == "queen"
                        strength = self.queen_str() if queen else MONSTERS[m][0]
                        pw = p_win(p.bonus(queen), strength)
                        fame = 3 if queen else MONSTERS[m][2]
                        if pw >= 0.2:
                            cands.append(("ranged", pw * fame * 1.5 + (4 if queen else 0), n))
            for kind, val, extra in cands:
                steps = dd + (cost if kind in ("explore",) else 0) + (1 if kind == "ranged" else 0)
                reach = steps <= ab
                score = val / (1 + dd) * (1.0 if reach else 0.35)
                if score > best_score:
                    best_score = score
                    best = (("goto" if kind == "fight" else kind), self.path_to(parent, pos), extra)
        if best and len(best[1]) == 1 and best[0] == "goto":
            return None
        return best

    # ---- konec kola
    def end_round(self):
        rng = self.rng
        for pos, t in list(self.board.items()):
            if t.monster == "matka":
                for d in range(6):
                    if self.connected(pos, d):
                        self.infect(nb(pos, d))
        d = rng.randint(0, 5)
        newly = []
        for pos, t in list(self.board.items()):
            if t.infected and self.connected(pos, d):
                newly.append(nb(pos, d))
        for q in newly:
            self.infect(q)
        if d + 1 >= self.cfg["spore_burst_min"]:
            self.add_spore(1)
        self.add_spore(self.infected_count() // self.cfg["spore_per_infected"])

    def play(self):
        while self.result is None:
            self.round += 1
            if self.round > self.cfg["max_rounds"]:
                self.result = "timeout"
                break
            for p in self.players:
                self.take_turn(p)
                if self.result:
                    break
            if self.result:
                break
            if self.queen_pos is None and not self.any_frontier():
                self.stuck = True
                self.result = "stuck"
                break
            self.end_round()
        return self


# ---------------------------------------------------------------- statistiky
def run(n_games, seed, cfg=CONFIG, quiet=False):
    rng = random.Random(seed)
    report = {}
    for n in (2, 3, 4, 5):
        res = Counter()
        rounds, tiles, queen_r, falls, spore_end = [], [], [], [], []
        hero_games, hero_wins, hero_fame = Counter(), Counter(), defaultdict(list)
        fame_src = Counter()
        for _ in range(n_games):
            heroes = rng.sample(list(HEROES), n)
            g = Game(heroes, rng, cfg).play()
            res[g.result] += 1
            rounds.append(g.round)
            tiles.append(len(g.board))
            spore_end.append(g.spore)
            falls.append(sum(p.falls for p in g.players))
            if g.queen_round:
                queen_r.append(g.queen_round)
            for p in g.players:
                hero_games[p.name] += 1
                hero_fame[p.name].append(p.total_fame)
                for k, v in p.fame.items():
                    if not k.startswith("_"):
                        fame_src[k] += v
            if g.result == "win":
                top = max(p.total_fame for p in g.players)
                winners = [p for p in g.players if p.total_fame == top]
                for w in winners:
                    hero_wins[w.name] += 1 / len(winners)
        avg = lambda xs: sum(xs) / len(xs) if xs else 0
        report[n] = {
            "win%": 100 * res["win"] / n_games,
            "loss%": 100 * res["loss"] / n_games,
            "stuck%": 100 * res["stuck"] / n_games,
            "timeout%": 100 * res["timeout"] / n_games,
            "rounds": avg(rounds),
            "tiles": avg(tiles),
            "queen_round": avg(queen_r),
            "falls": avg(falls),
            "spore_end": avg(spore_end),
            "hero_win": {h: 100 * hero_wins[h] / max(1, hero_games[h]) for h in HEROES},
            "hero_fame": {h: avg(hero_fame[h]) for h in HEROES},
            "fame_src": dict(fame_src),
        }
    if not quiet:
        print_report(report, n_games)
    return report


def print_report(report, n_games):
    print(f"\n=== {n_games} her pro každý počet hráčů ===\n")
    print("hráči | výhra% | prohra% | zasek% | kola | dlaždic | královna v kole | pády/hra | Sporoměr na konci")
    for n, r in report.items():
        print(f"  {n}   | {r['win%']:5.1f} | {r['loss%']:6.1f} | {r['stuck%']:5.1f} | {r['rounds']:4.1f} |"
              f" {r['tiles']:5.1f}  | {r['queen_round']:8.1f}      | {r['falls']:5.2f}   | {r['spore_end']:4.1f}")
    print("\nHrdina   | šance vyhrát (když hráči vyhrají), průměr přes 2–5 hráčů | průměrná sláva")
    for h in HEROES:
        wins = sum(r["hero_win"][h] for r in report.values()) / len(report)
        fame = sum(r["hero_fame"][h] for r in report.values()) / len(report)
        print(f"  {h:8s} | {wins:5.1f} % | {fame:4.1f}")
    src = Counter()
    for r in report.values():
        src.update(r["fame_src"])
    tot = sum(src.values()) or 1
    print("\nZdroje slávy:", ", ".join(f"{k} {100 * v / tot:.0f} %" for k, v in src.most_common()))


if __name__ == "__main__":
    games = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
    seed = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    run(games, seed)
