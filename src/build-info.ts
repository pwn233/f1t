declare const __APP_VERSION__: string;
declare const __BUILD_SHA__: string;

/** Injected by Vite `define` (vite.config.ts), in builds and in tests. */
export const APP_VERSION: string = __APP_VERSION__;
export const BUILD_SHA: string = __BUILD_SHA__;
export const REPO_URL = "https://github.com/pwn233/f1t";
