import { getRequestEvent, query } from '$app/server'
import { examListLabelSchemas } from '#lib/schemas/exam-list.ts'
import { fetchBackendJson } from '#lib/server/backend/http.ts'
import { fetchLatestModuleDetail } from '#lib/server/backend/module-details.ts'
import { z } from 'zod/v4'

export const getLatestModuleDetail = query(z.uuid(), async (id) => {
  const { fetch } = getRequestEvent()
  return fetchLatestModuleDetail(fetch, id)
})

/** Exam phases in their chronological order with their labels. */
export const getExamPhases = query(async () => {
  const { fetch } = getRequestEvent()
  return fetchBackendJson(
    fetch,
    '/api/examPhases',
    examListLabelSchemas.examPhases,
    'Prüfungsphasen konnten nicht geladen werden'
  )
})
