import { dayOf } from './dates.ts'
import {
  CALENDAR_VISIBLE_DAY_END,
  CALENDAR_VISIBLE_DAY_START,
  type CalendarEvent
} from './types.ts'

/** First and last visible minute of the time grid. */
export const DAY_START = parseInt(CALENDAR_VISIBLE_DAY_START) * 60
export const DAY_END = parseInt(CALENDAR_VISIBLE_DAY_END) * 60

export const HOUR_HEIGHT = 72
const MIN_HEIGHT = 22
const MINUTES_PER_DAY = 1440

/** Distance of a minute from the top of the time grid in px. */
export const topOf = (minute: number) => ((minute - DAY_START) * HOUR_HEIGHT) / 60

/** An event with everything placing and labelling it needs, so that no date is parsed twice. */
export interface Item {
  event: CalendarEvent
  /** Source and id; unique among the items of a calendar, also when the backend sends an id twice. */
  key: string
  allDay: boolean
  background: boolean
  firstDay: number
  /** Inclusive; an end at 00:00 does not reach that day. */
  lastDay: number
  /** Wall-clock minute on `firstDay`. */
  from: number
  /** Wall-clock minute on `lastDay`, at most 1440. */
  to: number
  /** Epoch milliseconds. */
  start: number
  end: number
}

const items = new WeakMap<CalendarEvent, Item>()

/** Cached per event object: an unchanged event keeps its item and with it its rendered element. */
export function toItem(event: CalendarEvent): Item {
  let item = items.get(event)
  if (!item) items.set(event, (item = parse(event)))
  return item
}

function parse(event: CalendarEvent): Item {
  const allDay = event.allDay ?? false
  const firstDay = dayOf(event.start)
  const base = {
    event,
    key: `${event.extendedProps.source}:${event.id}`,
    allDay,
    background: event.display === 'background',
    firstDay
  }
  if (allDay) {
    const lastDay = Math.max(firstDay, event.end ? dayOf(event.end) - 1 : firstDay)
    // Days as UTC milliseconds only order the items.
    const [start, end] = [firstDay, lastDay + 1].map((day) => day * MINUTES_PER_DAY * 60_000)
    return { ...base, lastDay, from: 0, to: MINUTES_PER_DAY, start, end }
  }
  const start = new Date(event.start)
  let end = new Date(event.end ?? start)
  // An event without duration counts as one hour.
  if (end <= start) end = new Date(start.getTime() + 3_600_000)
  let lastDay = dayOf(end)
  let to = end.getHours() * 60 + end.getMinutes()
  if (to === 0 && lastDay > firstDay) {
    lastDay -= 1
    to = MINUTES_PER_DAY
  }
  return {
    ...base,
    lastDay,
    from: start.getHours() * 60 + start.getMinutes(),
    to,
    start: start.getTime(),
    end: end.getTime()
  }
}

const collator = new Intl.Collator('de')

/** Display order: start, longer first, all-day first, title. The key keeps ties in place when data is reloaded. */
export function compareItems(a: Item, b: Item): number {
  return (
    a.start - b.start ||
    b.end - a.end ||
    Number(b.allDay) - Number(a.allDay) ||
    collator.compare(a.event.title, b.event.title) ||
    (a.key < b.key ? -1 : 1)
  )
}

/** The items of all events, unsorted: only the visible ones need the display order. */
export function toItems(events: CalendarEvent[]): Item[] {
  const keys = new Set<string>()
  return events.map((event) => {
    const item = toItem(event)
    let key = item.key
    while (keys.has(key)) key += '+'
    keys.add(key)
    return key === item.key ? item : { ...item, key }
  })
}

/** The items touching the days from `first` to `last`. */
export const itemsBetween = (items: Item[], first: number, last: number) =>
  items.filter((item) => item.firstDay <= last && item.lastDay >= first)

/** Position of a timed event in its day column: px vertically, fractions of the width horizontally. */
export interface TimedPlacement {
  item: Item
  top: number
  height: number
  left: number
  width: number
  continuesBefore: boolean
  continuesAfter: boolean
}

/** Whether two events share more than their edge; the tolerance absorbs rounding. */
const meet = (a: TimedPlacement, b: TimedPlacement) =>
  Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) > 0.01

/**
 * Places the timed events of a day, given in display order, side by side without overlap. Only events
 * that meet divide the width, and each takes the space left free next to it.
 */
export function placeDay(items: Item[], day: number): TimedPlacement[] {
  const placements: TimedPlacement[] = []
  const lanes: TimedPlacement[][] = []

  for (const item of items) {
    if (item.allDay || item.background || item.firstDay > day || item.lastDay < day) continue
    const from = item.firstDay < day ? 0 : item.from
    const to = item.lastDay > day ? MINUTES_PER_DAY : item.to
    if (to <= DAY_START || from >= DAY_END) continue
    const top = topOf(Math.max(from, DAY_START))
    const placement = {
      item,
      top,
      // Applied before looking for collisions, otherwise short events would cover the next ones.
      height: Math.max(topOf(Math.min(to, DAY_END)) - top, MIN_HEIGHT),
      left: 0,
      width: 1,
      continuesBefore: item.firstDay < day || from < DAY_START,
      continuesAfter: item.lastDay > day || to > DAY_END
    }
    const lane = lanes.find((lane) => !meet(lane[lane.length - 1], placement))
    if (lane) lane.push(placement)
    else lanes.push([placement])
    placements.push(placement)
  }

  // From left to right. Events of one lane never meet, so whatever an event meets further on is right of it.
  const ordered = lanes.flat()
  const right = ordered.map((a, i) => {
    const met: number[] = []
    for (let j = i + 1; j < ordered.length; j++) if (meet(a, ordered[j])) met.push(j)
    return met
  })
  // Length of the longest chain from an event to the right edge, itself included.
  const chain: number[] = []
  for (let i = ordered.length - 1; i >= 0; i--) {
    chain[i] = 1 + right[i].reduce((longest, j) => Math.max(longest, chain[j]), 0)
  }
  // The longest chain divides the space evenly that the events before it have left.
  ordered.forEach((a, i) => {
    const edge = a.left + (1 - a.left) / chain[i]
    for (const j of right[i]) ordered[j].left = Math.max(ordered[j].left, edge)
  })
  ordered.forEach((a, i) => {
    a.width = right[i].reduce((edge, j) => Math.min(edge, ordered[j].left), 1) - a.left
  })
  return placements
}

/** An event in a row of days, over `span` columns from `col`. */
export interface Bar {
  item: Item
  col: number
  span: number
  lane: number
  continuesBefore: boolean
  continuesAfter: boolean
}

/**
 * Places items, given in display order, as bars over consecutive days with at most `lanes` lanes, below 31.
 * A day with more items keeps its last lane free for their number, `hidden`. A bar without a common free lane is split.
 */
export function placeRow(items: Item[], days: number[], lanes: number) {
  const bars: Bar[] = []
  const hidden = days.map(() => 0)
  // Free lanes per day as bits.
  const free = days.map((day) => {
    const count = items.filter(
      (item) => !item.background && item.firstDay <= day && item.lastDay >= day
    ).length
    return (1 << (count > lanes ? lanes - 1 : lanes)) - 1
  })

  for (const item of items) {
    if (item.background) continue
    const last = Math.min(item.lastDay - days[0], days.length - 1)
    let col = Math.max(item.firstDay - days[0], 0)
    while (col <= last) {
      let common = free[col]
      let end = col
      while (end <= last && common & free[end]) common &= free[end++]
      if (end === col) {
        hidden[col++]++
        continue
      }
      const bit = common & -common
      for (let i = col; i < end; i++) free[i] ^= bit
      bars.push({
        item,
        col,
        span: end - col,
        lane: 31 - Math.clz32(bit),
        continuesBefore: item.firstDay < days[0] + col,
        continuesAfter: item.lastDay >= days[0] + end
      })
      col = end
    }
  }
  return { bars, hidden }
}
