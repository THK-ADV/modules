import { fmtCourseType } from '#lib/formats.ts'
import { examModuleAbbrevs } from '#lib/schemas/exam-planning.ts'
import { fmtDayMonth, fmtMinute } from './dates.ts'
import type { Item } from './layout.ts'
import {
  BOOKING_KIND_COLORS,
  COURSE_TYPE_COLORS,
  EXAM_COLOR,
  isScheduleLike,
  type CalendarEvent
} from './types.ts'

/** What every view shows of an event. `short` replaces the title where space is scarce. */
export interface EventText {
  title: string
  short: string
  color: string
  /** One letter for the kind of the event. */
  badge: string
}

export function eventText({
  title,
  backgroundColor,
  extendedProps: props
}: Pick<CalendarEvent, 'title' | 'backgroundColor' | 'extendedProps'>) {
  let text: EventText = { title, short: title, color: backgroundColor ?? '', badge: '' }
  if (isScheduleLike(props)) {
    const { courseType, courseAbbrev } = props.raw
    text = {
      title,
      short: courseAbbrev || title,
      color: COURSE_TYPE_COLORS[courseType],
      badge: fmtCourseType(courseType).charAt(0)
    }
  } else if (props.source === 'booking') {
    text.color = BOOKING_KIND_COLORS[props.kind]
    text.badge = props.kind === 'campus' ? 'C' : 'F'
  } else if (props.source === 'exam') {
    text = { title, short: examModuleAbbrevs(props.raw), color: EXAM_COLOR, badge: 'P' }
  }
  return text
}

/** The real times, also when only a part of the event is visible. */
export function timeText({ from, to, firstDay, lastDay }: Item) {
  if (firstDay === lastDay) return `${fmtMinute(from)} - ${fmtMinute(to)}`
  return `${fmtDayMonth(firstDay)} ${fmtMinute(from)} - ${fmtDayMonth(lastDay)} ${fmtMinute(to)}`
}

/** Name for assistive technology: compact variants show neither the time nor the full title. */
export const eventLabel = (item: Item) =>
  item.allDay ? item.event.title : `${timeText(item)} ${item.event.title}`
