import { cn } from "@/lib/utils";

const COLOURS = ["bg-file-a", "bg-file-b", "bg-file-c", "bg-file-d"];
export const fileLetter = (slot: number) => "ABCD"[slot] ?? "?";

/** Colour + letter for a file (SPEC §8). One open file draws in ink. */
export function FileDot({
  slot,
  ink,
  className,
}: {
  slot: number;
  ink?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
        ink ? "bg-foreground text-background" : cn(COLOURS[slot], "text-[#161614]"),
        className,
      )}
    >
      {fileLetter(slot)}
    </span>
  );
}
