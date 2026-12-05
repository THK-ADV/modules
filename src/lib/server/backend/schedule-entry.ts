import type { CalendarEvent, ScheduleEventProps } from '#lib/calendar/index.ts'
import { COURSE_TYPE_COLORS } from '#lib/calendar/types.ts'
import type {
  ScheduleEntry,
  ScheduleEntryCreate,
  ScheduleEntryEdit
} from '#lib/schemas/schedule.ts'

// Note(BK9C2F): Event and write-request mapping is a twin of Note(BK9C2F) in
// booking.ts. Keep calendar event shape and ISO write payloads in sync.
export type ScheduleEntryWriteRequest = Omit<ScheduleEntryEdit, 'id' | 'start' | 'end'> & {
  start: string
  end: string
}

export function toScheduleEvent(entry: ScheduleEntry): CalendarEvent<ScheduleEventProps> {
  return {
    id: entry.id,
    title: entry.courseName,
    start: entry.start,
    end: entry.end,
    backgroundColor: COURSE_TYPE_COLORS[entry.courseType] + 'CC',
    extendedProps: {
      source: 'schedule',
      raw: entry
    }
  }
}

export function toScheduleEvents(entries: ScheduleEntry[]): CalendarEvent<ScheduleEventProps>[] {
  return entries.map(toScheduleEvent)
}

export function toScheduleEntryWriteRequest(
  entry: ScheduleEntryCreate | ScheduleEntryEdit
): ScheduleEntryWriteRequest {
  return {
    course: entry.course,
    courseType: entry.courseType,
    rooms: entry.rooms,
    po: entry.po,
    lecturer: entry.lecturer,
    seriesId: entry.seriesId,
    start: entry.start.toISOString(),
    end: entry.end.toISOString()
  }
}
