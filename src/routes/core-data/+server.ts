import { resolve } from '$app/paths'
import { coreDataEntities } from '#lib/core-data/entities.js'
import { CORE_DATA_ROUTE_ID } from '#lib/routes.js'
import { redirect } from '@sveltejs/kit'

export function GET() {
  redirect(303, resolve(CORE_DATA_ROUTE_ID, { entity: coreDataEntities[0].key }))
}
