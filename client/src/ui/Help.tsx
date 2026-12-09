/** Okno „Jak hrát“ (vylepšení 4) – pravidla na jednu obrazovku. Plná pravidla: docs/PRAVIDLA.md. */
import { createPortal } from "react-dom";
import { RULES } from "@game/shared";

export function Help({ onClose }: { onClose: () => void }) {
  return createPortal(
    <div className="end-screen" onClick={onClose}>
      <div className="panel help" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Jak hrát">
        <h1>Jak hrát</h1>
        <p><b>Cíl:</b> Chrámem prorůstá houba. Prozkoumejte ho, najděte <b>Srdce chrámu</b> a porazte <b>Houbovou královnu</b>.
          Vyhrává hráč s nejvíc ★ slávou. Když Sporoměr dojde na {RULES.sporeMax}, houba vyhraje a prohráváte všichni.</p>
        <h2>Tvůj tah</h2>
        <ul>
          <li>Máš <b>{RULES.ab} akční body</b> (ve dvou hráčích {RULES.abTwoPlayers}). Zelené šestiúhelníčky u jména.</li>
          <li><span className="dot move" /> 👣 <b>Jít</b> na sousední pole – 1 AB za krok, jen otevřenými průchody.</li>
          <li>🧭 <b>Prozkoumat</b> (1 AB) – klikni na modré pole za otevřeným průchodem: vytáhne se náhodná dlaždice z balíčku, otočíš ji ⟲ ⟳, vstoupíš na ni a skoro vždy na tebe hned vyskočí příšera. Čím dál od Brány, tím silnější.</li>
          <li>♨ <b>Spálit spory</b> na zamořené dlaždici ({RULES.cost.burn} AB) – sníží Sporoměr a dá slávu.</li>
          <li>Odpočinek ({RULES.cost.rest} AB) léčí, na svatyni víc. Truhlu otevře klíč.</li>
          <li>⛏ <b>Těžit</b> ({RULES.cost.mine} AB) na Houbovém háji 🍄 a Podzemním potoce 💎. Za suroviny <b>postav</b> Tábor ⛺, Kovárnu ⚒ nebo Kasárna 🛡
            a v Kasárnách <b>vycvič družinu</b> (skřet +1, golem +2 a schytá zásah).</li>
        </ul>
        <h2>Souboj</h2>
        <p>Vstup na příšeru = souboj. Hodíš <b>2 kostkami</b> + síla hrdiny + zbraně + družina. Aspoň tolik jako síla příšery = výhra
          (sláva a <b>los kořisti</b> – suroviny, šťáva, klíč, poklad nebo trofej; silná příšera 2 losy), míň = zranění a ústup. Dvě šestky vždy vyhrají, dvě jedničky vždy prohrají.</p>
        <h2>Ovládání</h2>
        <p className="keys">
          <kbd>myš</kbd> otáčení · <kbd>kolečko</kbd> zoom · <kbd>pravé tl.</kbd> posun · <kbd>Mezerník</kbd> sledovat tah ·
          <kbd>H</kbd> celá deska · <kbd>E</kbd> konec tahu · <kbd>R</kbd> odpočinek · <kbd>?</kbd> nápověda
        </p>
        <p className="muted">Cíle na desce: 👣 jít · 🧭 prozkoumat · 🏹 střelba · ✦ kouzlo · ♨ spálit spory.
          V ⚙ nastavení je hlasitost a „Méně animací“.</p>
        <button onClick={onClose}>Rozumím</button>
      </div>
    </div>,
    document.body,
  );
}
