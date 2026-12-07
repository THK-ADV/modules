import { EXAM_PLAN_ROUTE_ID } from '#lib/routes.ts'
import { error } from '@sveltejs/kit'
import { z } from 'zod/v4'
import { examPlanTitle } from '../../(components)/exam-planning'
import { getExamPhases, getExamPlan } from '../../exam-planning.remote'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params, parent }) => {
  const { userInfo } = await parent()
  if (!userInfo?.hasExamPlanningViewPrivileges) {
    error(403, 'Keine Berechtigung für die Prüfungsplanung')
  }
  if (!z.uuid().safeParse(params.draftId).success) error(404, 'Prüfungsplan nicht gefunden')
  const [plan, phases] = await Promise.all([getExamPlan(params.draftId), getExamPhases()])
  return {
    draftId: params.draftId,
    breadcrumbLabels: { [EXAM_PLAN_ROUTE_ID]: examPlanTitle(plan, phases) }
  }
}
