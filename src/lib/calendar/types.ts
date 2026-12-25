import {
  isTeachingKind,
  type Booking,
  type CampusBooking,
  type TeachingBooking
} from '#lib/schemas/booking.ts'
import type {
  CourseType,
  ScheduleEntry,
  SemesterPlanEntry,
  SemesterPlanKind
} from '#lib/schemas/schedule.ts'
import type { ExamEntry } from '#lib/schemas/exam-planning.ts'

export const SELECTED_CALENDAR_VIEW_COOKIE_NAME = 'calendar:selected-view'
export const SELECTED_CALENDAR_DATE_COOKIE_NAME = 'calendar:selected-date'

/** The time grid shows these hours, always full ones. */
export const CALENDAR_VISIBLE_DAY_START = '08:00:00'
export const CALENDAR_VISIBLE_DAY_END = '21:00:00'

/**
 * Calendar view types supported by the calendar component.
 */
export type CalendarView = 'timeGridWeek' | 'dayGridMonth' | 'timeGridDay' | 'year'

/**
 * Extended props for holiday events.
 */
export interface HolidayEventProps {
  source: 'holiday'
}

/**
 * Extended props for semester plan events.
 */
export interface SemesterPlanEventProps extends Pick<SemesterPlanEntry, 'kind'> {
  source: 'semesterPlan'
}

/**
 * Extended props for schedule (lecture) events.
 */
export interface ScheduleEventProps {
  source: 'schedule'
  raw: ScheduleEntry
}

/**
 * Extended props for booking events. Teaching bookings are never mapped to `source: 'schedule'`,
 * otherwise planning drag/drop would hit `/scheduleEntries`.
 */
export type BookingEventProps =
  | { source: 'booking'; kind: 'teaching'; raw: TeachingBooking }
  | { source: 'booking'; kind: 'campus' | 'faculty'; raw: CampusBooking }

export type TeachingBookingEventProps = Extract<BookingEventProps, { kind: 'teaching' }>

/**
 * Generic so `raw` keeps the concrete entry type, published or draft: the schedule filter reads
 * `teachingUnits`, which only published appointments carry.
 */
export interface ExamEventProps<E extends ExamEntry = ExamEntry> {
  source: 'exam'
  raw: E
  methodLabels: string[]
}

/**
 * Discriminated union of all event extended props.
 * Use `props.source` to narrow the type.
 */
export type CalendarEventProps =
  | HolidayEventProps
  | SemesterPlanEventProps
  | ScheduleEventProps
  | BookingEventProps
  | ExamEventProps

/** Schedule entries and teaching bookings share renderer, filters and details. */
export function isScheduleLike(
  props: CalendarEventProps
): props is ScheduleEventProps | TeachingBookingEventProps {
  return props.source === 'schedule' || (props.source === 'booking' && isTeachingKind(props))
}

/**
 * Known event source types for the schedule calendar.
 */
export type EventSource = CalendarEventProps['source']

export const HOLIDAY_COLOR = '#5C5462'

/** Calendar background per kind; its white text reads in light and dark mode. */
export const SEMESTER_PLAN_KIND_COLORS: Record<SemesterPlanKind, string> = {
  exam: '#D06B5A',
  block: '#4E8E84',
  closed_building: HOLIDAY_COLOR
}

/** Day backgrounds per kind in the semester plan editor, in the hues of `SEMESTER_PLAN_KIND_COLORS`. */
export const SEMESTER_PLAN_KIND_CLASSES: Record<SemesterPlanKind, string> = {
  exam: 'bg-red-200 dark:bg-red-900',
  block: 'bg-teal-200 dark:bg-teal-800',
  closed_building: 'bg-stone-300 dark:bg-stone-600'
}

export const COURSE_TYPE_COLORS: Record<CourseType, string> = {
  lecture: '#3A8FBF',
  lab: '#2AA89E',
  seminar: '#F0A870',
  exercise: '#7059AA',
  tutorial: '#B43092'
}

export const EXAM_COLOR = '#B4533F'

export const BOOKING_KIND_COLORS: Record<CampusBooking['kind'], string> = {
  campus: '#873C0B',
  faculty: '#475569'
}

export function bookingEventColor(booking: Booking): string {
  return isTeachingKind(booking)
    ? COURSE_TYPE_COLORS[booking.courseType]
    : BOOKING_KIND_COLORS[booking.kind]
}

/** An event of the calendar. `extendedProps.source` tells its kind. */
export interface CalendarEvent<T extends CalendarEventProps = CalendarEventProps> {
  id: string
  title: string
  /** ISO string or date; a string without time is a local calendar date. */
  start: string | Date
  /** Exclusive. */
  end?: string | Date
  allDay?: boolean
  /** Shown behind the other events, without interaction. */
  display?: 'background'
  backgroundColor?: string
  extendedProps: T
}

/**
 * Arguments passed to the date select callback.
 */
export interface DateSelectInfo {
  start: Date
  end: Date
  allDay: boolean
}

/**
 * Arguments passed to the event click callback.
 */
export interface EventClickInfo {
  event: {
    id: string
    extendedProps: CalendarEventProps
  }
  jsEvent: MouseEvent
}

/**
 * Arguments passed to the event drop callback. The event stays at its new times until `revert` is called or it
 * arrives with other times, so call it after success as well.
 */
export interface EventDropInfo {
  eventId: string
  extendedProps: CalendarEventProps
  newStart: Date | null
  newEnd: Date | null
  revert: () => void
}

/**
 * Arguments passed to the event copy callback (Option/Alt + drag).
 */
export interface EventCopyInfo {
  eventId: string
  extendedProps: CalendarEventProps
  newStart: Date | null
  newEnd: Date | null
  revert: () => void
}

/**
 * Arguments passed to the event resize callback, `revert` as for drops.
 */
export interface EventResizeInfo {
  eventId: string
  extendedProps: CalendarEventProps
  newStart: Date | null
  newEnd: Date | null
  revert: () => void
}

/**
 * Information about the visible date range, passed to callbacks.
 */
export interface DateRangeInfo {
  /** Start of the visible date range */
  start: Date
  /** End of the visible date range */
  end: Date
}
