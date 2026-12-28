// PROTOTYPE switcher (wayfinder ticket #30): dev builds only.
import { useEffect } from "react";
import { protoVariant, VARIANTS, type Variant } from "./variant";

const keys = Object.keys(VARIANTS) as Variant[];

function go(step: number) {
  const i = keys.indexOf(protoVariant());
  const next = keys[(i + step + keys.length) % keys.length]!;
  const url = new URL(location.href);
  url.searchParams.set("variant", next);
  location.replace(url); // reload-stable and shareable; open files restore from storage
}

export function PrototypeSwitcher() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable], [role=slider], [role=dialog]"))
        return;
      if (e.key === "[") go(-1);
      if (e.key === "]") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const v = protoVariant();
  return (
    <div className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-1 rounded-full bg-fuchsia-700 px-2 py-1 text-xs text-white shadow-xl">
      <button
        type="button"
        aria-label="Previous variant"
        className="size-8 rounded-full hover:bg-white/20"
        onClick={() => go(-1)}
      >
        ‹
      </button>
      <span className="px-2">
        PROTOTYPE {v} · {VARIANTS[v]} · scroll Summary, Zones, Details, Settings, page · [ ]
      </span>
      <button
        type="button"
        aria-label="Next variant"
        className="size-8 rounded-full hover:bg-white/20"
        onClick={() => go(1)}
      >
        ›
      </button>
    </div>
  );
}
