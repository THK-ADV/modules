import { command, getRequestEvent, query } from '$app/server'
import {
  calendarHolidayListResponseSchema,
  semesterPhasesSchema,
  semesterPlanEntrySchema,
  semesterPlanEntryWriteSchema
} from '#lib/schemas/schedule.ts'
import { fetchBackend, fetchBackendJson } from '#lib/server/backend/http.ts'
import { fetchPlanningSemesters } from '#lib/server/backend/plan-draft.ts'
import { error } from '@sveltejs/kit'
import { z } from 'zod/v4'

const semesterId = z.string().regex(/^(wise|sose)_\d{4}$/, 'Ungültiges Semester')
const entries = '/auth-api/semesterPlan'
const phases = '/auth-api/semesterPhases'
const entryErrors = {
  400: 'Ungültiger Eintrag: Das Ende darf nicht vor dem Beginn liegen',
  404: 'Der Eintrag existiert nicht mehr',
  409: 'Der Zeitraum überschneidet sich mit einem anderen Eintrag derselben Art'
}

/** Sends a write request and fails with the German message of a known error status. */
async function send(
  path: string,
  fallback: string,
  errors: Partial<Record<number, string>>,
  method: string,
  body?: unknown
) {
  const { fetch } = getRequestEvent()
  const resp = await fetchBackend(
    fetch,
    path,
    fallback,
    {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    },
    Object.keys(errors).map(Number)
  )
  const message = errors[resp.status]
  if (message) error(resp.status, message)
  return resp
}

/** The current and next semester. */
export const getSemesters = query(() => fetchPlanningSemesters(getRequestEvent().fetch))

/** Entries of the semester, ordered by start. */
export const getSemesterPlan = query(semesterId, (semester) =>
  fetchBackendJson(
    getRequestEvent().fetch,
    `/api/semesterPlan?semester=${semester}`,
    z.array(semesterPlanEntrySchema),
    'Semesterplan konnte nicht geladen werden'
  )
)

/** Phases of all semesters. */
export const getSemesterPhases = query(() =>
  fetchBackendJson(
    getRequestEvent().fetch,
    '/api/semesterPhases',
    z.array(semesterPhasesSchema),
    'Semesterhälften konnten nicht geladen werden'
  )
)

/** Public holidays of the current and next year. */
export const getHolidays = query(() =>
  fetchBackendJson(
    getRequestEvent().fetch,
    '/api/holidays',
    calendarHolidayListResponseSchema,
    'Feiertage konnten nicht geladen werden'
  )
)

/** Creates an entry and refreshes the plan of `semester`. */
export const createSemesterPlanEntry = command(
  semesterPlanEntryWriteSchema.safeExtend({ semester: semesterId }),
  async ({ semester, ...entry }) => {
    const resp = await send(
      entries,
      'Eintrag konnte nicht angelegt werden',
      entryErrors,
      'POST',
      entry
    )
    await getSemesterPlan(semester).refresh()
    return semesterPlanEntrySchema.parse(await resp.json())
  }
)

/** Replaces an entry and refreshes the plan of `semester`. */
export const updateSemesterPlanEntry = command(
  semesterPlanEntryWriteSchema.safeExtend({ id: z.uuid(), semester: semesterId }),
  async ({ id, semester, ...entry }) => {
    const resp = await send(
      `${entries}/${id}`,
      'Eintrag konnte nicht gespeichert werden',
      entryErrors,
      'PUT',
      entry
    )
    await getSemesterPlan(semester).refresh()
    return semesterPlanEntrySchema.parse(await resp.json())
  }
)

/** Deletes an entry and refreshes the plan of `semester`. */
export const deleteSemesterPlanEntry = command(
  z.object({ id: z.uuid(), semester: semesterId }),
  async ({ id, semester }) => {
    await send(`${entries}/${id}`, 'Eintrag konnte nicht gelöscht werden', entryErrors, 'DELETE')
    await getSemesterPlan(semester).refresh()
  }
)

/** Creates or replaces the phases of a semester. */
export const saveSemesterPhases = command(semesterPhasesSchema, async (semesterPhases) => {
  await send(
    phases,
    'Semesterhälften konnten nicht gespeichert werden',
    {
      400: 'Die Semesterhälften müssen aufeinander folgen, dürfen sich nicht überschneiden und müssen im Semester liegen'
    },
    'PUT',
    semesterPhases
  )
  await getSemesterPhases().refresh()
})

export const deleteSemesterPhases = command(semesterId, async (semester) => {
  await send(
    `${phases}/${semester}`,
    'Semesterhälften konnten nicht gelöscht werden',
    {
      404: 'Für dieses Semester sind keine Semesterhälften hinterlegt'
    },
    'DELETE'
  )
  await getSemesterPhases().refresh()
})
