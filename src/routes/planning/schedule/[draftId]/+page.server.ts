import { PLAN_ROUTE_ID } from '#lib/routes.js'
import { fmtSemester } from '#lib/formats.js'
import { loadCurrentSemesterBookings } from '#lib/server/backend/booking.js'
import {
  fetchHolidays,
  fetchSemesterEntries,
  getCalendarCookies
} from '#lib/server/backend/calendar.js'
import { fetchPlanDraft } from '#lib/server/backend/plan-draft.js'
import { error } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ fetch, cookies, params, parent }) => {
  const { user, userInfo } = await parent()

  if (!userInfo?.hasSchedulePlanningViewPrivileges) {
    throw error(403, { message: 'Keine Berechtigung für die Stundenplanung' })
  }

  const [holidays, semesterEntries, draft] = await Promise.all([
    fetchHolidays(fetch),
    fetchSemesterEntries(fetch),
    fetchPlanDraft(fetch, params.draftId, 'schedule')
  ])

  if (draft.planDraft.publishedAt !== null) {
    throw error(409, { message: 'Veröffentlichte Planungen können nicht bearbeitet werden' })
  }

  const bookingData = await loadCurrentSemesterBookings(fetch, user, true, draft.planDraft.semester)

  const { timeGrid, monthBg } = holidays
  const { selectedCalendarView, selectedCalendarDate } = getCalendarCookies(cookies)

  return {
    holidays: timeGrid,
    holidaysMonth: monthBg,
    semesterEntries,
    ...bookingData,
    selectedCalendarView,
    selectedCalendarDate,
    planDraft: draft.planDraft,
    semester: draft.semester,
    breadcrumbLabels: { [PLAN_ROUTE_ID]: fmtSemester(draft.semester) }
  }
}
