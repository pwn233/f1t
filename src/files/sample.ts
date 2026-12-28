// "Try a sample ride" (SPEC §2, §11): the bundled, precached sample opens like any file.
import { messages } from "@/i18n/messages";
import { notify } from "@/lib/toast";
import { useFiles } from "@/store/files";
import { useSettings } from "@/store/settings";

export const SAMPLE_NAME = "sample-ride.fit";

export async function openSample(): Promise<void> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}${SAMPLE_NAME}`);
    if (!res.ok) throw new Error(String(res.status));
    const file = new File([await res.blob()], SAMPLE_NAME);
    await useFiles.getState().addFiles([file], { sample: true });
  } catch {
    notify({ title: messages[useSettings.getState().lang].sampleFailed });
  }
}
