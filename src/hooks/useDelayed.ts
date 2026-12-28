import { useEffect, useState } from "react";

/** True once `on` has stayed true for `ms` (e.g. "Reading…" only after about 300 ms, SPEC §7). */
export function useDelayed(on: boolean, ms: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setLate(true), ms);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [on, ms]);
  return on && late;
}
