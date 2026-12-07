import { defineEnvVars } from '@sveltejs/kit/env'

export const variables = defineEnvVars({
  BACKEND_URL_PREFIX: { static: true },
  GITHUB_OWNER: { static: true },
  GITHUB_REPO: { static: true },
  KEYCLOAK_CLIENT_ID: { static: true },
  KEYCLOAK_REALM: { static: true },
  KEYCLOAK_URL: { static: true }
})
