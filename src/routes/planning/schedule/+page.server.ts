import { fetchPlanDrafts, fetchPlanningSemesters } from '#lib/server/backend/plan-draft.js'
import { createPlanDraftViews } from '#lib/types/plan-draft.js'
import { error } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ fetch, parent }) => {
  const { userInfo } = await parent()

  if (!userInfo?.hasSchedulePlanningViewPrivileges) {
    throw error(403, { message: 'Keine Berechtigung für die Stundenplanung' })
  }

  const [semesters, allDrafts] = await Promise.all([
    fetchPlanningSemesters(fetch),
    fetchPlanDrafts(fetch, 'schedule')
  ])

  const drafts = createPlanDraftViews(allDrafts, semesters)

  return { semesters, drafts }
}
