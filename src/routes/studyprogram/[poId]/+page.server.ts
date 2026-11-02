import { STUDYPROGRAM_ROUTE_ID } from '#lib/routes.js'
import { fmtStudyProgram } from '#lib/formats.js'
import { getStudyProgram } from '../studyprogram.remote'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ params }) => {
  const { studyProgram } = await getStudyProgram(params.poId)
  return {
    poId: params.poId,
    breadcrumbLabels: { [STUDYPROGRAM_ROUTE_ID]: fmtStudyProgram(studyProgram) }
  }
}
