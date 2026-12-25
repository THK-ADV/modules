/**
 * Calendar arithmetic on day numbers: days since 1970-01-01 of the local calendar date. They are plain
 * integers, so a day is always 1, also when the clock changes.
 */
const MS_PER_DAY = 86_400_000

/** Day number of a date. `YYYY-MM-DD` is a calendar date, everything else counts in local time. */
export function dayOf(value: string | Date): number {
  // `Date.parse` reads a date without time as UTC, which is exactly the day number.
  if (typeof value === 'string' && value.length === 10) return Date.parse(value) / MS_PER_DAY
  const date = new Date(value)
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY
}

const utc = (day: number) => new Date(day * MS_PER_DAY)

/** Local date at the given wall-clock minute of the day. */
export function dateOf(day: number, minute = 0): Date {
  const date = utc(day)
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, minute)
}

/** The day as `YYYY-MM-DD`. */
export const isoOf = (day: number) => utc(day).toISOString().slice(0, 10)

/** Weekday from 0 (Monday) to 6 (Sunday); day 0 was a Thursday. */
export const weekdayOf = (day: number) => (((day + 3) % 7) + 7) % 7

export const mondayOf = (day: number) => day - weekdayOf(day)

/** A weekday itself, otherwise the next one in the given direction: the calendar has no weekends. */
export function skipWeekend(day: number, direction: 1 | -1 = 1): number {
  const beyondFriday = weekdayOf(day) - 4
  if (beyondFriday <= 0) return day
  return direction === 1 ? day + 3 - beyondFriday : day - beyondFriday
}

/** Monday to Friday of the week starting at `monday`. */
export const weekdaysFrom = (monday: number) => [0, 1, 2, 3, 4].map((i) => monday + i)

/** ISO 8601 week number: the week belongs to the year of its Thursday. */
export function isoWeek(day: number): number {
  const thursday = mondayOf(day) + 3
  const firstOfYear = Date.UTC(utc(thursday).getUTCFullYear(), 0) / MS_PER_DAY
  return Math.floor((thursday - firstOfYear) / 7) + 1
}

/** Months since January 1970, so neighbouring months differ by 1, also over the turn of the year. */
export function monthOf(day: number): number {
  const date = utc(day)
  return (date.getUTCFullYear() - 1970) * 12 + date.getUTCMonth()
}

/** First day of a month as returned by `monthOf`. */
export const firstOfMonth = (month: number) => Date.UTC(1970, month) / MS_PER_DAY

export const dayOfMonth = (day: number) => utc(day).getUTCDate()

/** Wall-clock minutes as `HH:mm`. */
export function fmtMinute(minute: number): string {
  const hour = Math.floor(minute / 60) % 24
  return `${hour < 10 ? '0' : ''}${hour}:${minute % 60 < 10 ? '0' : ''}${minute % 60}`
}

/** Formats a day number. One formatter per format, never one per event. */
function dayFormat(options: Intl.DateTimeFormatOptions) {
  const format = new Intl.DateTimeFormat('de', { ...options, timeZone: 'UTC' })
  return (day: number) => format.format(utc(day))
}

/** `Mo` */
export const fmtWeekday = dayFormat({ weekday: 'short' })
/** `Montag` */
export const fmtWeekdayLong = dayFormat({ weekday: 'long' })
/** `11.1.` */
export const fmtDayMonth = dayFormat({ day: 'numeric', month: 'numeric' })
/** `11.01.` */
export const fmtDayMonthPadded = dayFormat({ day: '2-digit', month: '2-digit' })
/** `11. Januar 2027` */
export const fmtDayLong = dayFormat({ day: 'numeric', month: 'long', year: 'numeric' })
/** `Januar 2027` */
export const fmtMonth = dayFormat({ month: 'long', year: 'numeric' })
/** `Jan` */
export const fmtMonthShort = dayFormat({ month: 'short' })
/** `Januar` */
export const fmtMonthName = dayFormat({ month: 'long' })
/** `2027` */
export const fmtYear = dayFormat({ year: 'numeric' })
/** `11. Jan. 2027` */
const fmtDayMedium = dayFormat({ day: 'numeric', month: 'short', year: 'numeric' })
const fmtDayMonthShort = dayFormat({ day: 'numeric', month: 'short' })

/** `11 – 15. Jan. 2027`, `26. Apr. – 30. Mai 2027` or with both years. */
export function fmtDayRange(first: number, last: number): string {
  const start =
    monthOf(first) === monthOf(last)
      ? dayOfMonth(first)
      : utc(first).getUTCFullYear() === utc(last).getUTCFullYear()
        ? fmtDayMonthShort(first)
        : fmtDayMedium(first)
  return `${start} – ${fmtDayMedium(last)}`
}
