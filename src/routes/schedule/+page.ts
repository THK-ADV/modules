import { scheduleFilter } from '#lib/stores/schedule-filter.svelte.ts'
import type { PageLoad } from './$types'

export const load: PageLoad = async ({ data }) => {
  await scheduleFilter.init()
  return data
}
