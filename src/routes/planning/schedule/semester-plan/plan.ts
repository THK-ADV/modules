import { fmtDate } from '#lib/formats.ts'
import {
  semesterPlanKindLabels,
  type SemesterPhases,
  type SemesterPlanEntry,
  type SemesterPlanKind
} from '#lib/schemas/schedule.ts'
import type { Semester } from '#lib/schemas/semester.ts'
import { parseDate } from '@internationalized/date'
import { Blocks, ClipboardCheck, DoorClosed } from '@lucide/svelte'

/** Inclusive ISO date range. */
export type Range = { start: string; end: string }

/** Both semester halves, each missing until set. */
export type Halves = { first?: Range; second?: Range }

/** Paint mode of the calendar: inspect entries, set a half or create an entry of a kind. */
export type Mode = 'select' | 'first' | 'second' | SemesterPlanKind

/** Hatching that marks holidays as given, not editable. */
export const HATCH =
  'bg-[repeating-linear-gradient(135deg,var(--hatch)_0_1.5px,transparent_1.5px_5px)] [--hatch:color-mix(in_oklab,#5C5462_40%,transparent)] dark:[--hatch:color-mix(in_oklab,white_28%,transparent)]'

/** Day backgrounds of the semester halves, lighter than those of the entries on top. */
export const HALF_CLASSES = {
  first: 'bg-sky-100 dark:bg-sky-800/60',
  second: 'bg-violet-100 dark:bg-violet-800/50'
}

export const kinds = Object.keys(semesterPlanKindLabels) as SemesterPlanKind[]

/** Icon, short name for the mode bar and effect on lectures per kind. */
export const kindMeta = {
  exam: {
    icon: ClipboardCheck,
    short: 'Prüfung',
    effect: 'Keine Vorlesungen, Prüfungen finden statt'
  },
  block: {
    icon: Blocks,
    short: 'Blockwoche',
    effect: 'Keine regulären Vorlesungen, Blockveranstaltungen möglich'
  },
  closed_building: {
    icon: DoorClosed,
    short: 'Geschlossen',
    effect: 'Keine Veranstaltungen'
  }
} satisfies Record<SemesterPlanKind, { icon: typeof Blocks; short: string; effect: string }>

/** Yields every ISO date from `start` to `end`, both inclusive. */
export function* eachDay(start: string, end: string) {
  for (let d = parseDate(start); d.toString() <= end; d = d.add({ days: 1 })) yield d.toString()
}

const rangeFormat = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC'
})

/** Formats a range compactly, e.g. "14.–25.09.2026" or "08.02.2027". */
export const fmtRange = ({ start, end }: Range) =>
  rangeFormat.formatRange(new Date(start), new Date(end))

/** Names an entry, e.g. "Prüfungszeitraum optional". */
export const entryName = (e: Pick<SemesterPlanEntry, 'kind' | 'label'>) =>
  [semesterPlanKindLabels[e.kind], e.label].filter(Boolean).join(' ')

export const halvesOf = (p: SemesterPhases | undefined): Halves =>
  p
    ? {
        first: { start: p.firstHalfStart, end: p.firstHalfEnd },
        second: { start: p.secondHalfStart, end: p.secondHalfEnd }
      }
    : {}

/** The first rule the halves violate, if any. */
export function halvesError({ first, second }: Halves, semester: Semester) {
  if (!first) return 'Die erste Semesterhälfte fehlt'
  if (!second) return 'Die zweite Semesterhälfte fehlt'
  if (second.start <= first.end)
    return `Die zweite Hälfte muss nach dem ${fmtDate(first.end)} beginnen`
  if (first.start < semester.start || second.end >= semester.end)
    return `Die Semesterhälften müssen im ${semester.deLabel} liegen`
}

/** ISO week of a date: the week of the year that holds its Thursday. */
export function isoWeek(iso: string) {
  const thursday = new Date(iso)
  thursday.setUTCDate(thursday.getUTCDate() + 3 - ((thursday.getUTCDay() + 6) % 7))
  const jan1 = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  return Math.floor((thursday.getTime() - jan1) / 864e5 / 7) + 1
}
