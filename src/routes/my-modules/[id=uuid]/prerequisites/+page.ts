import { moduleUpdateState } from '#lib/stores/store.svelte.js'
import type { PageLoad } from './$types'

export const load: PageLoad = async ({ fetch, data }) => {
  await moduleUpdateState.fetchPrerequisitesInfo(fetch)
  return data
}
