import { command, getRequestEvent, query } from '$app/server'
import {
  courseMergeSchema,
  courseSchema,
  coursesSchema,
  courseWriteSchema
} from '#lib/schemas/courses.ts'
import { fetchBackend, fetchBackendJson } from '#lib/server/backend/http.ts'
import { z } from 'zod/v4'

const courses = '/auth-api/courses'
const json = (method: string, body: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
})

/** All courses with their modules and the modules without course. */
export const getCourses = query(async () => {
  const { fetch } = getRequestEvent()
  return fetchBackendJson(
    fetch,
    courses,
    coursesSchema,
    'Veranstaltungen konnten nicht geladen werden'
  )
})

export const createCourse = command(courseWriteSchema, async (course) => {
  const { fetch } = getRequestEvent()
  const created = await fetchBackendJson(
    fetch,
    courses,
    courseSchema,
    'Veranstaltung konnte nicht angelegt werden',
    json('POST', course)
  )
  await getCourses().refresh()
  return created
})

export const addCourseModule = command(
  z.object({ courseId: z.uuid(), moduleId: z.uuid() }),
  async ({ courseId, moduleId }) => {
    const { fetch } = getRequestEvent()
    await fetchBackend(
      fetch,
      `${courses}/${courseId}/modules/${moduleId}`,
      'Modul konnte nicht hinzugefügt werden',
      {
        method: 'PUT'
      }
    )
    await getCourses().refresh()
  }
)

/** Replaces name, abbreviation, phase and modules of the course. */
export const updateCourse = command(
  courseWriteSchema.extend({ id: z.uuid() }),
  async ({ id, ...course }) => {
    const { fetch } = getRequestEvent()
    const updated = await fetchBackendJson(
      fetch,
      `${courses}/${id}`,
      courseSchema,
      'Veranstaltung konnte nicht gespeichert werden',
      json('PUT', course)
    )
    await getCourses().refresh()
    return updated
  }
)

/** Fails with 409 and the backend message if a schedule entry, draft entry or booking references the course. */
export const deleteCourse = command(z.uuid(), async (id) => {
  const { fetch } = getRequestEvent()
  await fetchBackend(fetch, `${courses}/${id}`, 'Veranstaltung konnte nicht gelöscht werden', {
    method: 'DELETE'
  })
  await getCourses().refresh()
})

/** Merges the sources into the target. */
export const mergeCourses = command(courseMergeSchema, async (merge) => {
  const { fetch } = getRequestEvent()
  await fetchBackend(
    fetch,
    `${courses}/merge`,
    'Veranstaltungen konnten nicht zusammengeführt werden',
    json('POST', merge)
  )
  await getCourses().refresh()
})
