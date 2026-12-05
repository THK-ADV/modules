import { resolve } from '$app/paths'
import { coreDataEntities } from '#lib/core-data/entities.ts'
import { CORE_DATA_ROUTE_ID } from '#lib/routes.ts'
import { redirect } from '@sveltejs/kit'

export function GET() {
  redirect(303, resolve(CORE_DATA_ROUTE_ID, { entity: coreDataEntities[0].key }))
}
