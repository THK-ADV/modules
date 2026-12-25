import { z } from 'zod/v4'

export const semesterSchema = z.object({
  id: z.string().trim().min(1),
  year: z.number().int(),
  abbrev: z.string().trim().min(1),
  deLabel: z.string().trim().min(1),
  start: z.iso.date(),
  end: z.iso.date()
})

export type Semester = z.infer<typeof semesterSchema>

/** A semester from `start` to the excluded `end` in epoch milliseconds. */
export interface SemesterRange {
  id: string
  start: number
  end: number
}

// Semesters change at midnight in Berlin, which is UTC+1 on 1 March and UTC+2 on 1 September.
const summerStart = (year: number) => Date.UTC(year, 2, 1, -1)
const winterStart = (year: number) => Date.UTC(year, 8, 1, -2)

/** Mirrors the backend `Semester.of`, whatever the time zone of the browser. */
function semesterAt(time: number): SemesterRange {
  const year = new Date(time).getUTCFullYear()
  const summer = summerStart(year)
  const winter = winterStart(year)
  if (time < summer) return { id: `wise_${year - 1}`, start: winterStart(year - 1), end: summer }
  if (time < winter) return { id: `sose_${year}`, start: summer, end: winter }
  return { id: `wise_${year}`, start: winter, end: summerStart(year + 1) }
}

/** The semesters that intersect the range of epoch milliseconds, in order; `end` is exclusive. */
export function semestersIn(start: number, end: number): SemesterRange[] {
  const semesters: SemesterRange[] = []
  for (let time = start; time < end;) {
    const semester = semesterAt(time)
    semesters.push(semester)
    time = semester.end
  }
  return semesters
}
