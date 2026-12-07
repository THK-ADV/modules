import { defineParams } from '@sveltejs/kit/params'
import { coreDataKeySchema } from './lib/schemas/core-data.ts'
import { z } from 'zod/v4'

export const params = defineParams({
  coreEntity: coreDataKeySchema,
  uuid: z.uuid()
})
