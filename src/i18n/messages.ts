const en = {
  appName: "f1t",
  settings: "Settings",
  close: "Close",
  cancel: "Cancel",
  edit: "Edit",
  done: "Done",
  dropTitle: "DROP\n.FIT",
  dropHint: "anywhere on this screen",
  chooseFiles: "Choose files",
  trySample: "Try a sample ride",
  privacy: "Opened on your device. Nothing is uploaded.",
  lastOpened: "Last opened",
  reopen: "Reopen",
  appearance: "Appearance",
  theme: "Theme",
  themeAuto: "Auto",
  themeLight: "Light",
  themeDark: "Dark",
  units: "Units",
  distanceSpeed: "Distance & speed",
  metric: "Metric",
  imperial: "Imperial",
  temperature: "Temperature",
  language: "Language",
  charts: "Charts",
  smoothing: "Smoothing",
  smoothingOff: "Off",
  about: "About",
  version: "Version",
  sourceCode: "Source code",
  github: "GitHub",
  opensNewTab: "opens in a new tab",

  // File card (SPEC §2.1)
  openFiles: "Open files",
  change: "Change",
  remove: "Remove",
  add: "Add",
  replace: "Replace",
  show: "Show",
  hide: "Hide",
  makePrimary: "Make primary",
  primary: "primary",
  hidden: "hidden",
  reading: "Reading…",
  moreFiles: (n: number) => `+${n} files`,
  filesOpen: (n: number) => `${n} files open`,
  addToCompare: "+ Add file to compare",
  fileActions: (name: string) => `Actions for ${name}`,
  panelsSoon: "Panels arrive in the next build step.",

  // Row ⚠ (SPEC §7)
  incomplete: (at: string) => `Incomplete file: data ends at ${at}`,
  checksum: "Checksum mismatch: some values may be off",

  // Session picker (SPEC §7 Multisport)
  pickSessions: "Pick sessions",
  pickSessionsHint: (max: number) => `Same sport only, up to ${max}.`,
  addSessions: (n: number) => (n === 1 ? "Add 1 session" : `Add ${n} sessions`),

  // Toasts (SPEC §7)
  notFit: (name: string) => `Couldn't read ${name}: not a FIT file.`,
  unreadable: (name: string) => `Couldn't read ${name}: the file is damaged.`,
  noData: (name: string) => `Couldn't read ${name}: it has no activity data.`,
  notActivity: (name: string, type: string) =>
    `${name} is a ${type} file. f1t opens activity files.`,
  otherSport: (name: string, sport: string, open: string) =>
    `Not added: ${name} is ${sport}, open files are ${open}.`,
  overMax: (n: number) =>
    `Not added: ${n} ${n === 1 ? "file" : "files"}, max 4 open. Remove one first.`,
  notAddedCount: (n: number) => `Not added: ${n} files.`,
  details: "Details",
  removed: (name: string) => `Removed ${name}.`,
  undo: "Undo",
  restoreFailed: "Couldn't restore last files. Open them again.",
  dismiss: "Dismiss",
};

/** Same keys as English; strings stay strings, message functions keep their signature. */
export type Messages = { [K in keyof typeof en]: (typeof en)[K] };
export type MessageKey = keyof Messages;

const th: Messages = {
  appName: "f1t",
  settings: "การตั้งค่า",
  close: "ปิด",
  cancel: "ยกเลิก",
  edit: "แก้ไข",
  done: "เสร็จ",
  dropTitle: "วาง\n.FIT",
  dropHint: "ที่ใดก็ได้บนหน้าจอนี้",
  chooseFiles: "เลือกไฟล์",
  trySample: "ลองไฟล์ตัวอย่าง",
  privacy: "เปิดบนอุปกรณ์ของคุณ ไม่มีการอัปโหลด",
  lastOpened: "เปิดล่าสุด",
  reopen: "เปิดอีกครั้ง",
  appearance: "รูปลักษณ์",
  theme: "ธีม",
  themeAuto: "อัตโนมัติ",
  themeLight: "สว่าง",
  themeDark: "มืด",
  units: "หน่วย",
  distanceSpeed: "ระยะทางและความเร็ว",
  metric: "เมตริก",
  imperial: "อิมพีเรียล",
  temperature: "อุณหภูมิ",
  language: "ภาษา",
  charts: "กราฟ",
  smoothing: "การปรับเส้นให้เรียบ",
  smoothingOff: "ปิด",
  about: "เกี่ยวกับ",
  version: "เวอร์ชัน",
  sourceCode: "ซอร์สโค้ด",
  github: "GitHub",
  opensNewTab: "เปิดในแท็บใหม่",

  openFiles: "ไฟล์ที่เปิดอยู่",
  change: "เปลี่ยน",
  remove: "นำออก",
  add: "เพิ่ม",
  replace: "แทนที่",
  show: "แสดง",
  hide: "ซ่อน",
  makePrimary: "ตั้งเป็นไฟล์หลัก",
  primary: "หลัก",
  hidden: "ซ่อนอยู่",
  reading: "กำลังอ่าน…",
  moreFiles: (n) => `+${n} ไฟล์`,
  filesOpen: (n) => `เปิดอยู่ ${n} ไฟล์`,
  addToCompare: "+ เพิ่มไฟล์เพื่อเปรียบเทียบ",
  fileActions: (name) => `การทำงานสำหรับ ${name}`,
  panelsSoon: "แผงข้อมูลจะมาในขั้นถัดไป",

  incomplete: (at) => `ไฟล์ไม่สมบูรณ์: ข้อมูลสิ้นสุดที่ ${at}`,
  checksum: "ค่าตรวจสอบไม่ตรง: บางค่าอาจคลาดเคลื่อน",

  pickSessions: "เลือกช่วงกิจกรรม",
  pickSessionsHint: (max) => `กีฬาเดียวกันเท่านั้น สูงสุด ${max}`,
  addSessions: (n) => `เพิ่ม ${n} ช่วง`,

  notFit: (name) => `อ่าน ${name} ไม่ได้: ไม่ใช่ไฟล์ FIT`,
  unreadable: (name) => `อ่าน ${name} ไม่ได้: ไฟล์เสียหาย`,
  noData: (name) => `อ่าน ${name} ไม่ได้: ไม่มีข้อมูลกิจกรรม`,
  notActivity: (name, type) => `${name} เป็นไฟล์ประเภท ${type} f1t เปิดได้เฉพาะไฟล์กิจกรรม`,
  otherSport: (name, sport, open) => `ไม่ได้เพิ่ม: ${name} เป็น${sport} แต่ไฟล์ที่เปิดอยู่เป็น${open}`,
  overMax: (n) => `ไม่ได้เพิ่ม: ${n} ไฟล์ เปิดได้สูงสุด 4 ไฟล์ นำออกก่อนหนึ่งไฟล์`,
  notAddedCount: (n) => `ไม่ได้เพิ่ม: ${n} ไฟล์`,
  details: "รายละเอียด",
  removed: (name) => `นำ ${name} ออกแล้ว`,
  undo: "เลิกทำ",
  restoreFailed: "กู้คืนไฟล์ล่าสุดไม่ได้ เปิดไฟล์อีกครั้ง",
  dismiss: "ปิด",
};

export const messages = { en, th } as const;

/** Sport names: `label` for the friendly label, `noun` for sentences ("is running"). */
const SPORTS_EN: Record<string, { label: string; noun: string }> = {
  cycling: { label: "Ride", noun: "cycling" },
  running: { label: "Run", noun: "running" },
  walking: { label: "Walk", noun: "walking" },
  hiking: { label: "Hike", noun: "hiking" },
  swimming: { label: "Swim", noun: "swimming" },
  transition: { label: "Transition", noun: "a transition" },
};
const SPORTS_TH: Record<string, { label: string; noun: string }> = {
  cycling: { label: "ปั่น", noun: "ปั่นจักรยาน" },
  running: { label: "วิ่ง", noun: "การวิ่ง" },
  walking: { label: "เดิน", noun: "การเดิน" },
  hiking: { label: "เดินป่า", noun: "การเดินป่า" },
  swimming: { label: "ว่ายน้ำ", noun: "การว่ายน้ำ" },
  transition: { label: "เปลี่ยนกีฬา", noun: "ช่วงเปลี่ยนกีฬา" },
};

const words = (s: string) => s.replace(/_/g, " ");

export function sportName(
  sport: string,
  lang: keyof typeof messages,
): { label: string; noun: string } {
  const known = (lang === "th" ? SPORTS_TH : SPORTS_EN)[sport];
  if (known) return known;
  const w = words(sport);
  return { label: w.charAt(0).toUpperCase() + w.slice(1), noun: w };
}

/** A FIT file type for messages ("course", "monitoring b"). */
export const fileTypeName = words;
