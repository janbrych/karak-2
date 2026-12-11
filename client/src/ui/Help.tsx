/** Okno „Jak hrát“ – pravidla na jednu obrazovku. Plná pravidla: docs/PRAVIDLA.md. */
import { createPortal } from "react-dom";
import { RULES } from "@game/shared";

export function Help({ onClose }: { onClose: () => void }) {
  return createPortal(
    <div className="end-screen" onClick={onClose}>
      <div className="panel help" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Jak hrát">
        <h1>Jak hrát</h1>
        <p><b>Cíl:</b> Sbírej <b>jantary</b> 🟠🔶 z poražených příšer, postav si město a vycvič armádu. Najdi <b>Královnino doupě</b> a porazte
          <b> Houbovou královnu</b> (síla {RULES.queen.base} + stráže) – kdo ji porazí, bere Královský jantar (4,5 bodu) a hra končí. Vyhrává nejvíc bodů.</p>
        <h2>Tvůj tah = {RULES.actions} akce</h2>
        <ul>
          <li>Před <b>každou akcí</b> smíš udělat <b>1 krok</b> 👣 na sousední dílek (rokle nepustí).</li>
          <li>🧭 <b>Průzkum</b> – klikni na modré pole: vytáhne se dílek (nejdřív úroveň I, pak II), otočíš ho a vstoupíš. Vylezou
            <b> příšery</b> (na I jedna skupina, na II dvě) a hned se bojuje.</li>
          <li>⛏ <b>Sběr</b> – dílek ukazuje ikonky 🍄 🪵 🪨, tolik dostaneš.</li>
          <li>🏰 <b>Město</b> (🪵2) na prázdném dílku. V něm <b>stavíš budovy</b> a <b>najímáš oddíly</b> (1 surovina za kostku).</li>
          <li>❤ <b>Léčení</b> +{RULES.heal}. V Bráně se zotavíš úplně a zbavíš moru.</li>
        </ul>
        <h2>Bitva</h2>
        <p>Házíš kostkou hrdiny a pak kostkami vybraných oddílů – <b>jednou po druhé</b> (🎲 nebo Enter), nebo zbytek naráz. Sečti <b>meče ⚔</b> (+ zbraně): aspoň tolik jako síla příšer = výhra a jejich <b>kořist</b>
          (zbraň, kouzlo, amulet, vozík surovin nebo jantar – vidíš ji nad příšerami). <b>Lebka</b> na kostce hrdiny = −1 ❤, na oddílu = oddíl padne.
          Dvojitá lebka = bída: nejbohatší soupeř přijde o suroviny a jeho město dostane mor. Prohra = ústup. Bitva ukončí tah.</p>
        <p><b>Sláva ★</b> = nejsilnější skupina, kterou jsi porazil(a) (max {RULES.fameMax}). Tolik oddílů smíš mít.</p>
        <h2>Ovládání</h2>
        <p className="keys">
          <kbd>myš</kbd> otáčení · <kbd>kolečko</kbd> zoom · <kbd>pravé tl.</kbd> posun · <kbd>Mezerník</kbd> sledovat tah ·
          <kbd>H</kbd> celá deska · <kbd>E</kbd> konec tahu · <kbd>R</kbd> léčení · <kbd>?</kbd> nápověda
        </p>
        <p className="muted">Cíle na desce: 👣 jít · ⚔ zaútočit · 🧭 prozkoumat. V ⚙ nastavení je hlasitost a „Méně animací“.</p>
        <button onClick={onClose}>Rozumím</button>
      </div>
    </div>,
    document.body,
  );
}
