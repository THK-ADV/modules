import type {
  ScheduleEntry,
  ScheduleEntryCreate,
  ScheduleEntryEdit
} from '#lib/schemas/schedule.ts'

// Note(BK9C2F): Write-request mapping is a twin of Note(BK9C2F) in booking.ts.
// Keep ISO write payloads in sync.
export type ScheduleEntryWriteRequest = Omit<ScheduleEntryEdit, 'id' | 'start' | 'end'> & {
  start: string
  end: string
}

/**
 * Lets entries with equal rooms, lecturers or POs share one array, since series repeat them. Remote
 * functions keep shared references, which about halves a semester on the wire and in the browser.
 * The arrays must not be mutated.
 */
export function shareArrays(entries: ScheduleEntry[]): ScheduleEntry[] {
  const arrays = new Map<string, unknown[]>()
  const share = <T>(array: T[]): T[] => {
    const key = JSON.stringify(array)
    const known = arrays.get(key) as T[] | undefined
    if (!known) arrays.set(key, array)
    return known ?? array
  }
  return entries.map((entry) => ({
    ...entry,
    rooms: share(entry.rooms),
    lecturer: share(entry.lecturer),
    po: share(entry.po)
  }))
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
