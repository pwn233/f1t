import { useSettings } from "@/store/settings";
import { messages, type Messages } from "./messages";

/** Current-language message dictionary (hand-rolled i18n, SPEC §10). */
export function useT(): Messages {
  const lang = useSettings((s) => s.lang);
  return messages[lang];
}
