import { loadCurrentSemesterBookings } from '#lib/server/backend/booking.js'
import {
  fetchHolidays,
  fetchSemesterEntries,
  getCalendarCookies
} from '#lib/server/backend/calendar.js'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ fetch, cookies, parent }) => {
  const { user } = await parent()

  const [holidays, semesterEntries, bookingData] = await Promise.all([
    fetchHolidays(fetch),
    fetchSemesterEntries(fetch),
    loadCurrentSemesterBookings(fetch, user, false)
  ])

  const { selectedCalendarView, selectedCalendarDate } = getCalendarCookies(cookies)

  const { timeGrid, monthBg } = holidays

  return {
    holidays: timeGrid,
    holidaysMonth: monthBg,
    semesterEntries,
    ...bookingData,
    selectedCalendarView,
    selectedCalendarDate
  }
}
