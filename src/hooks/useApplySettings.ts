import { useEffect } from "react";
import { useSettings } from "@/store/settings";
import { useMediaQuery } from "./useMediaQuery";

/** Keeps <html class="dark"> and <html lang> in sync with settings and the OS theme. */
/** Whether the dark theme is in effect (setting, or the OS in Auto). */
export function useIsDark(): boolean {
  const theme = useSettings((s) => s.theme);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  return theme === "dark" || (theme === "auto" && systemDark);
}

export function useApplySettings(): void {
  const lang = useSettings((s) => s.lang);
  const dark = useIsDark();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
}
