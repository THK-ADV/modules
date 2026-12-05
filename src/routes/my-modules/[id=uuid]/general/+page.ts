import { moduleUpdateState } from '#lib/stores/store.svelte.js'
import type { PageLoad } from './$types'

export const load: PageLoad = async ({ fetch }) => {
  await moduleUpdateState.fetchGenerationInformationState(fetch)
}
