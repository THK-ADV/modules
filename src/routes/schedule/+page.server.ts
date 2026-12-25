import { bookingAccess } from '#lib/server/backend/booking.ts'
import {
  fetchHolidays,
  fetchSemesterEntries,
  getCalendarCookies
} from '#lib/server/backend/calendar.ts'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ fetch, cookies, parent }) => {
  const { user } = await parent()

  const [holidays, semesterEntries] = await Promise.all([
    fetchHolidays(fetch),
    fetchSemesterEntries(fetch)
  ])

  const { selectedCalendarView, selectedCalendarDate } = getCalendarCookies(cookies)

  return {
    holidays,
    semesterEntries,
    ...bookingAccess(user),
    selectedCalendarView,
    selectedCalendarDate
  }
}
