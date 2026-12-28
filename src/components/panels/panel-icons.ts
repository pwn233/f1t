// One lucide icon per Panel (SPEC §8): shown muted before the Panel's title, in its loading
// skeleton, and in the hidden-panels list.
import {
  ActivityIcon,
  ChartColumnIcon,
  GaugeIcon,
  HeartPulseIcon,
  LayoutListIcon,
  ListTreeIcon,
  MapIcon,
  MountainIcon,
  RotateCwIcon,
  ThermometerIcon,
  TrendingUpIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import { isExtra, type PanelKey } from "@/panels/layout";

const ICONS: Record<string, LucideIcon> = {
  summary: LayoutListIcon,
  map: MapIcon,
  speed: GaugeIcon,
  heartRate: HeartPulseIcon,
  zones: ChartColumnIcon,
  altitude: MountainIcon,
  power: ZapIcon,
  cadence: RotateCwIcon,
  temperature: ThermometerIcon,
  grade: TrendingUpIcon,
  details: ListTreeIcon,
};

/** The Panel's icon; extra field charts share one. */
export const panelIcon = (key: PanelKey): LucideIcon =>
  (!isExtra(key) && ICONS[key]) || ActivityIcon;
