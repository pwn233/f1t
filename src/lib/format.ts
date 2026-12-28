/** Format a duration in seconds as h:mm:ss, or m:ss under an hour (SPEC §8). */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Format a distance in metres as kilometres with 2 decimals (SPEC §8). */
export function formatKm(metres: number): string {
  return (metres / 1000).toFixed(2);
}
