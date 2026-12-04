import { error } from '@sveltejs/kit'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ parent }) => {
  const { userInfo } = await parent()
  if (!userInfo?.hasSchedulePlanningPrivileges) {
    error(403, { message: 'Keine Berechtigung für die Veranstaltungsverwaltung' })
  }
}
