import { bookingAccess } from '#lib/server/backend/booking.ts'
import {
  fetchHolidays,
  fetchSemesterEntries,
  getCalendarCookies
} from '#lib/server/backend/calendar.ts'
import { error, redirect } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ fetch, cookies, parent }) => {
  const { user, userInfo } = await parent()

  if (userInfo?.hasSchedulePlanningPrivileges) {
    redirect(303, '/planning/schedule')
  }

  if (!userInfo?.hasScheduleBookingPrivileges) {
    throw error(403, { message: 'Keine Berechtigung für Einzelbuchungen' })
  }

  const [holidays, semesterEntries] = await Promise.all([
    fetchHolidays(fetch),
    fetchSemesterEntries(fetch)
  ])

  const { timeGrid, monthBg } = holidays
  const { selectedCalendarView, selectedCalendarDate } = getCalendarCookies(cookies)

  return {
    holidays: timeGrid,
    holidaysMonth: monthBg,
    semesterEntries,
    ...bookingAccess(user),
    selectedCalendarView,
    selectedCalendarDate
  }
}
