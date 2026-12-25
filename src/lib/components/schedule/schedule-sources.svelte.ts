import type {
  BookingEventProps,
  CalendarEvent,
  ExamEventProps,
  ScheduleEventProps
} from '#lib/calendar/index.ts'
import { COURSE_TYPE_COLORS } from '#lib/calendar/types.ts'
import type { PublishedExamEntry } from '#lib/schemas/exam-planning.ts'
import type { ScheduleEntry } from '#lib/schemas/schedule.ts'
import type { ScheduleFilter } from '#lib/stores/schedule-filter.svelte.ts'
import type { BookingKind } from '#lib/schemas/booking.ts'
import { semestersIn, type SemesterRange } from '#lib/schemas/semester.ts'
import type { RemoteQuery } from '$app/server'
import { untrack } from 'svelte'
import { on } from 'svelte/events'
import { fetchBookings } from './booking.remote'
import type { ScheduleEntryEditorApi } from './schedule-entry-editor-api'
import { fetchPublishedExamEntries } from './schedule.remote'

/** Epoch milliseconds; `end` is exclusive. */
interface DateRange {
  start: number
  end: number
}

interface ScheduleSourceOptions {
  filter: ScheduleFilter
  loadScheduleEntries: ScheduleEntryEditorApi['load']
  bookingKinds: BookingKind[]
  /** Editors read their own writes; the read-only calendar uses the backend cache. */
  bypassCache: boolean
  /** Shows published exams, which only the read-only calendar does. */
  exams?: boolean
}

/** Longer ranges than a month view load as whole semesters only. */
const MAX_RANGE = 45 * 86_400_000

/**
 * Remote queries for the visible range, loaded only while their source is shown. All sources load
 * per semester, so paging and filtering need no requests. Schedule entries are many (about 3,000 or
 * 1 MB per semester): the first view loads only its range, the whole semester follows on navigation.
 */
export class ScheduleSources {
  #range = $state.raw<DateRange>()
  /** Semesters that intersect the range; replaced only when they change. */
  #semesters = $state.raw<SemesterRange[]>([])
  #navigated = $state(false)
  readonly #options: () => ScheduleSourceOptions

  constructor(options: () => ScheduleSourceOptions) {
    this.#options = options

    // Editors pick up the changes of others when a semester is shown again and when they return to
    // the window.
    $effect(() => {
      if (!this.#options().bypassCache) return
      const shown = this.#shown
      const revalidate = () => {
        for (const held of [this.#entries.semesters, this.#entries.ranges, this.#heldBookings]) {
          held.revalidate(shown)
        }
      }
      untrack(revalidate)
      return on(window, 'focus', revalidate)
    })
  }

  /** Called by the calendar on navigation with epoch milliseconds; `end` is exclusive. */
  show(start: number, end: number) {
    if (this.#range?.start === start && this.#range.end === end) return
    if (this.#range || end - start > MAX_RANGE) this.#navigated = true
    this.#range = { start, end }
    const semesters = semestersIn(start, end)
    if (
      semesters[0]?.id !== this.#semesters[0]?.id ||
      semesters.length !== this.#semesters.length
    ) {
      this.#semesters = semesters
    }
  }

  readonly #entries = $derived.by(() => {
    const { loadScheduleEntries: load, bypassCache } = this.#options()
    const held = () =>
      new HeldQueries(({ start, end }: DateRange) => load({ start, end, bypassCache }))
    return { semesters: held(), ranges: held() }
  })

  readonly #heldBookings = $derived.by(() => {
    const { bookingKinds: kinds, bypassCache } = this.#options()
    return new HeldQueries(({ id }: SemesterRange) =>
      fetchBookings({ semester: id, kinds, bypassCache })
    )
  })

  readonly #heldExams = new HeldQueries(({ start, end }: SemesterRange) =>
    fetchPublishedExamEntries({ start, end })
  )

  readonly #entryBlocks = $derived.by(() =>
    this.#navigated && this.#options().filter.showSchedule
      ? this.#semesters.map((semester) => this.#entries.semesters.get(semester))
      : []
  )

  /** Semesters whose block is not there yet; the visible range fills in for them. */
  readonly #missing = $derived(this.#semesters.filter((_, i) => !this.#entryBlocks[i]?.current))

  readonly #entryRange = $derived.by(() => {
    const range = this.#range
    if (!range || range.end - range.start > MAX_RANGE || this.#missing.length === 0) return
    return this.#options().filter.showSchedule ? this.#entries.ranges.get(range) : undefined
  })

  /** While a range loads, the one shown before stays, so that common events do not blink. */
  readonly #rangeEntries = $derived(
    this.#entryRange && (this.#entryRange.current ?? this.#entries.ranges.latest())
  )

  readonly scheduleEntries: ScheduleEntry[] = $derived([
    ...this.#entryBlocks.flatMap((query) => query.current ?? []),
    ...(this.#rangeEntries ?? []).filter((entry) =>
      this.#missing.some((semester) => startsIn(semester, entry))
    )
  ])

  readonly bookings: RemoteQuery<CalendarEvent<BookingEventProps>[]>[] = $derived.by(() => {
    const { showSchedule, showCampus, showFaculty } = this.#options().filter
    return showSchedule || showCampus || showFaculty
      ? this.#semesters.map((semester) => this.#heldBookings.get(semester))
      : []
  })

  readonly #examBlocks = $derived.by(() => {
    const { filter, exams } = this.#options()
    return exams && filter.showExams && filter.examsFilterable
      ? this.#semesters.map((semester) => this.#heldExams.get(semester))
      : []
  })

  /** Exams load by overlap: one across the end of a semester is in both and counts for the first. */
  readonly examEntries: CalendarEvent<ExamEventProps<PublishedExamEntry>>[] = $derived(
    this.#examBlocks.flatMap((query, i) =>
      (query.current ?? []).filter((exam) => i === 0 || startsIn(this.#semesters[i], exam))
    )
  )

  readonly #shown = $derived(
    [...this.#entryBlocks, this.#entryRange, ...this.bookings, ...this.#examBlocks].filter(
      (query) => query !== undefined
    )
  )

  /** Sources whose last load failed. */
  readonly failed = $derived(this.#shown.filter((query) => query.error !== undefined))

  retry() {
    for (const query of this.failed) if (!query.loading) query.refresh()
  }

  /** Applies saved schedule entries to everything loaded, without refetching it. */
  patchScheduleEntries(changed: ScheduleEntry[], removedIds: string[] = []) {
    this.#entries.semesters.patch(changed, removedIds)
    this.#entries.ranges.patch(changed, removedIds)
  }

  /** Applies saved bookings to everything loaded, without refetching it. */
  patchBookings(changed: CalendarEvent<BookingEventProps>[], removedIds: string[] = []) {
    this.#heldBookings.patch(changed, removedIds)
  }
}

interface Dated {
  id: string
  start: string | Date
}

function startsIn(range: DateRange, { start }: Dated) {
  const time = new Date(start).getTime()
  return time >= range.start && time < range.end
}

/** The three semesters of a calendar year and one more. */
const MAX_HELD = 4
/** Editors reload data older than this once it is shown again. */
const STALE_AFTER = 60_000

/**
 * The last shown queries of a source by range. SvelteKit shares queries by their arguments, but
 * evicts one as soon as its proxies are garbage collected. Holding them here keeps them, within a
 * bound, and makes hidden ones reachable for patches.
 */
class HeldQueries<Range extends DateRange, T extends Dated> {
  // Least recently shown first
  readonly #held = new Map<string, { range: Range; query: RemoteQuery<T[]>; loadedAt: number }>()
  readonly #load: (range: Range) => RemoteQuery<T[]>

  constructor(load: (range: Range) => RemoteQuery<T[]>) {
    this.#load = load
  }

  get(range: Range): RemoteQuery<T[]> {
    const id = `${range.start}-${range.end}`
    let held = this.#held.get(id)
    if (!held) {
      const query = this.#load(range)
      // One that is ready at once is left over from an earlier visit and misses the patches since.
      held = { range, query, loadedAt: untrack(() => query.ready) ? 0 : Date.now() }
    }
    this.#held.delete(id)
    this.#held.set(id, held)
    if (this.#held.size > MAX_HELD) this.#held.delete(this.#held.keys().next().value!)
    return held.query
  }

  /** Data of the last shown query that has loaded. */
  latest(): T[] | undefined {
    return [...this.#held.values()].findLast(({ query }) => query.current)?.query.current
  }

  /** Reloads stale queries among the shown ones, which keep their data until the new one arrives. */
  revalidate(shown: unknown[]) {
    const now = Date.now()
    for (const held of this.#held.values()) {
      if (now - held.loadedAt <= STALE_AFTER || !shown.includes(held.query) || held.query.loading)
        continue
      held.loadedAt = now
      held.query.refresh()
    }
  }

  /** Replaces, adds and removes entries. Untouched ones keep their identity, so the calendar redraws only the changed ones. */
  patch(changed: T[], removedIds: string[]) {
    const touched = new Set([...removedIds, ...changed.map(({ id }) => id)])
    for (const { range, query } of this.#held.values()) {
      const apply = (entries: T[]) => [
        ...entries.filter(({ id }) => !touched.has(id)),
        ...changed.filter((entry) => startsIn(range, entry))
      ]
      if (query.loading) {
        // Keep writes in order on top of the response, even if it predates the save.
        const release = query.withOverride(apply)
        const settle = () => {
          const entries = query.current
          const failed = query.error !== undefined
          release()
          if (entries) query.set(entries)
          if (failed) query.refresh()
        }
        query.then(settle, settle)
      } else {
        const failed = query.error !== undefined
        if (query.current) query.set(apply(query.current))
        if (failed) query.refresh()
      }
    }
  }
}

const scheduleEvents = new WeakMap<ScheduleEntry, CalendarEvent<ScheduleEventProps>>()

/** Calendar event of the entry, the same object on every call, so that filtering redraws nothing that stays. */
export function toScheduleEvent(entry: ScheduleEntry): CalendarEvent<ScheduleEventProps> {
  let event = scheduleEvents.get(entry)
  if (!event) {
    event = {
      id: entry.id,
      title: entry.courseName,
      start: entry.start,
      end: entry.end,
      backgroundColor: COURSE_TYPE_COLORS[entry.courseType] + 'CC',
      extendedProps: { source: 'schedule', raw: entry }
    }
    scheduleEvents.set(entry, event)
  }
  return event
}
