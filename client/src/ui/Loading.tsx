/** Ukazatel načítání modelů (krok 5.12) – první načtení na mobilu trvá i několik sekund. */
import { useProgress } from "@react-three/drei";

export function Loading() {
  const { active, progress, loaded, total } = useProgress();
  if (!active) return null;
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="loading-hex" />
      <span>Načítám chrám… {Math.round(progress)} %</span>
      <span className="muted">{loaded}/{total}</span>
    </div>
  );
}
