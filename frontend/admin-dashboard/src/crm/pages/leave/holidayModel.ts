/**
 * Holiday calendar — pure helpers (11 Dec 2026). Karnex's own office calendar
 * (`/api/leave/holidays`), kept by HR on the Leave Desk and read by every employee
 * on their Leave tab. No React here — `holidayModel.test.ts` covers it.
 */

export type HolidayKind = "National" | "Festival" | "Regional";

export type Holiday = {
  id: number; date: string; year: number; name: string; kind: HolidayKind; optional: boolean;
  locations: string[]; note: string | null; weekday: string; past: boolean; days_away: number;
  long_weekend: boolean; mine: boolean; updated_by?: string | null;
};

export type HolidayDoc = { url: string; name: string; by?: string; at?: string };

export type HolidayCalendarData = {
  year: number; holidays: Holiday[]; years: { year: number; count: number }[];
  document: HolidayDoc | null; offices: string[]; my_office: string | null;
  kinds: HolidayKind[]; can_edit: boolean;
  counts: { total: number; mandatory: number; optional: number; upcoming: number };
};

export type HolidayDraft = {
  id?: number; date: string; name: string; kind: HolidayKind; optional: boolean; locations: string[]; note: string;
};

export const KINDS: HolidayKind[] = ["National", "Festival", "Regional"];

/** One colour family per kind: date tile gradient, chip, dot (year view). */
export const KIND_LOOK: Record<HolidayKind, { tile: string; chip: string; dot: string; words: string }> = {
  National: { tile: "from-indigo-500 to-blue-600", chip: "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30",
    dot: "bg-indigo-500 text-white", words: "Office closed across India" },
  Festival: { tile: "from-amber-500 to-orange-600", chip: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30",
    dot: "bg-orange-500 text-white", words: "A festival holiday" },
  Regional: { tile: "from-teal-500 to-emerald-600", chip: "bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30",
    dot: "bg-teal-500 text-white", words: "Only for the offices named" },
};
export const OPTIONAL_LOOK = {
  tile: "from-slate-400 to-slate-500",
  chip: "bg-surface-2 text-secondary ring-subtle",
  dot: "bg-surface-1 text-secondary ring-2 ring-inset ring-slate-400",
};

export const lookOf = (h: Pick<Holiday, "kind" | "optional">) =>
  h.optional ? { ...KIND_LOOK[h.kind] ?? KIND_LOOK.National, ...OPTIONAL_LOOK } : KIND_LOOK[h.kind] ?? KIND_LOOK.National;

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
  "October", "November", "December"];

/** "Today" · "Tomorrow" · "in 5 days" · "in 3 weeks" · "in 2 months" · "Passed". */
export function awayText(days: number): string {
  if (days < 0) return "Passed";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}

/** The parts of a yyyy-mm-dd date with no time zone shift. */
export function dayParts(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m: m - 1, d };
}

export function weekdayOf(iso: string, style: "short" | "long" = "short"): string {
  const { y, m, d } = dayParts(iso);
  return new Date(y, m, d).toLocaleDateString("en-IN", { weekday: style });
}

export type HolidayFilter = { q: string; kind: "all" | HolidayKind | "optional"; office: string; showPast: boolean };
export const EMPTY_FILTER: HolidayFilter = { q: "", kind: "all", office: "", showPast: true };

export function filterHolidays(list: Holiday[], f: HolidayFilter): Holiday[] {
  const q = f.q.trim().toLowerCase();
  return list.filter((h) => {
    if (!f.showPast && h.past) return false;
    if (f.kind === "optional" && !h.optional) return false;
    if (f.kind !== "all" && f.kind !== "optional" && (h.kind !== f.kind || h.optional)) return false;
    if (f.office && h.locations.length > 0 && !h.locations.some((l) => l.toLowerCase() === f.office.toLowerCase())) return false;
    if (q && !`${h.name} ${h.note || ""} ${h.locations.join(" ")} ${h.kind}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function groupByMonth(list: Holiday[]): { month: number; label: string; items: Holiday[] }[] {
  const out: { month: number; label: string; items: Holiday[] }[] = [];
  for (const h of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
    const m = dayParts(h.date).m;
    const last = out[out.length - 1];
    if (last && last.month === m) last.items.push(h);
    else out.push({ month: m, label: MONTHS[m], items: [h] });
  }
  return out;
}

/** The next holiday the person gets (theirs, mandatory first in a tie, not past). */
export function nextHoliday(list: Holiday[]): Holiday | null {
  return [...list].filter((h) => !h.past && h.mine)
    .sort((a, b) => a.date.localeCompare(b.date) || Number(a.optional) - Number(b.optional))[0] ?? null;
}

/** A month as Monday-first weeks of day numbers (null = padding). */
export function monthWeeks(year: number, month: number): (number | null)[][] {
  const first = (new Date(year, month, 1).getDay() + 6) % 7;     // Monday = 0
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export const isoOf = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** What stops a holiday from saving (the server's rule), or null. */
export function draftProblem(d: HolidayDraft): string | null {
  if (!d.date) return "Pick the date.";
  if (!d.name.trim()) return "Type the holiday's name.";
  if (d.kind === "Regional" && d.locations.length === 0) return "Pick the offices a regional holiday is for.";
  return null;
}

export const emptyDraft = (year: number): HolidayDraft => ({
  date: `${year}-01-01`, name: "", kind: "National", optional: false, locations: [], note: "",
});

export const draftOf = (h: Holiday): HolidayDraft => ({
  id: h.id, date: h.date, name: h.name, kind: h.kind, optional: h.optional, locations: h.locations, note: h.note || "",
});

/** Names HR can pick with one tap (India). */
export const NAME_PICKS = ["Republic Day", "Holi", "Gudi Padwa", "Good Friday", "Eid al-Fitr", "Maharashtra Day",
  "Independence Day", "Ganesh Chaturthi", "Gandhi Jayanti", "Dussehra", "Diwali", "Bhai Dooj", "Christmas"];
