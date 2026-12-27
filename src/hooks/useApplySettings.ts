import { useEffect } from "react";
import { useSettings } from "@/store/settings";
import { useMediaQuery } from "./useMediaQuery";

/** Keeps <html class="dark"> and <html lang> in sync with settings and the OS theme. */
export function useApplySettings(): void {
  const theme = useSettings((s) => s.theme);
  const lang = useSettings((s) => s.lang);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const dark = theme === "dark" || (theme === "auto" && systemDark);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
}
