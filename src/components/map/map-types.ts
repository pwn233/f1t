import type { Track } from "@/map/track";

export interface MapTrack {
  id: string;
  slot: number;
  track: Track;
}

export interface RouteMapProps {
  tracks: MapTrack[];
  /** One file draws in ink (SPEC §8). */
  single: boolean;
  /** False: a static preview the page scrolls past (touch, SPEC §5). */
  interactive: boolean;
  /** Ctrl/⌘ + wheel to zoom, so the page still scrolls (desktop in place). */
  cooperative: boolean;
  themeKey: "light" | "dark";
  /** Shows the full-screen button. */
  onExpand?: () => void;
  /** Called once the basemap (or its blank fallback) and the tracks have drawn. */
  onReady?: () => void;
  labels: {
    fitTracks: string;
    startFinish: string;
    fullScreen: string;
    zoomIn: string;
    zoomOut: string;
    noWebgl: string;
    noBasemap: string;
  };
}

export const STYLES = {
  light: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/dark",
} as const;

export const MAP_COLOR_VARS = ["--file-a", "--file-b", "--file-c", "--file-d"];

export function hasWebGL2(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}
