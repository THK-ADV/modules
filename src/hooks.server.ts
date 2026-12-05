import { dev } from '$app/env'
import type { RouteId } from '$app/types'
import { BACKEND_URL_PREFIX } from '$app/env/private'
import { getValidAccessToken } from '#lib/server/auth.ts'
import { redirect } from '@sveltejs/kit'
import type { Handle } from '@sveltejs/kit/hooks'

/**
 * API Proxy Configuration
 *
 * These prefixes are used to proxy frontend requests to the backend service.
 * The SvelteKit handle function intercepts requests with these prefixes and
 * forwards them to the backend defined by BACKEND_URL_PREFIX.
 */

/**
 * Prefix for authenticated API requests to the backend.
 * - Requires a valid access token which is automatically added as Authorization header
 * - URL rewriting: /auth-api/some/path -> BACKEND_URL_PREFIX/some/path
 */
const AUTH_API_PREFIX = '/auth-api'

/**
 * Prefix for unauthenticated API requests to the backend.
 * - No authentication required, requests are proxied as-is
 * - URL rewriting: /api/some/path -> BACKEND_URL_PREFIX/some/path
 */
const API_PREFIX = '/api'

const protectedRoutePrefixes = [
  '/modules/[id=uuid]/history',
  '/my-modules',
  '/module-approvals',
  '/studyprogram',
  '/planning',
  '/invigilations',
  '/settings',
  '/core-data',
  '/permissions',
  '/git'
  // `/planning` has no page of its own, so it is no route id, but it protects every route below it
] as const satisfies readonly (RouteId | '/planning')[]

function isProtectedRoute(routeId: RouteId | null): boolean {
  if (!routeId) return false

  return protectedRoutePrefixes.some(
    (prefix) => routeId === prefix || routeId.startsWith(`${prefix}/`)
  )
}

export const handle: Handle = async ({ event, resolve }) => {
  // check if current route is protected. redirect to login if not authenticated
  if (isProtectedRoute(event.route.id)) {
    const accessToken = await getValidAccessToken(event.cookies, event.fetch)

    if (!accessToken) {
      console.log('[protected] redirecting to login', event.url.pathname)
      const redirectTo = `${event.url.pathname}${event.url.search}`
      throw redirect(303, `/login?redirectTo=${encodeURIComponent(redirectTo)}`)
    }

    return await resolve(event)
  }

  // handle authenticated requests by setting the access token in the request headers
  if (event.url.pathname.startsWith(AUTH_API_PREFIX)) {
    const accessToken = await getValidAccessToken(event.cookies, event.fetch)
    if (!accessToken) {
      return new Response('Unauthorized', { status: 401 })
    }

    const incomingHeaders = Object.fromEntries(event.request.headers)
    // Do not forward browser cookies to the backend.
    delete incomingHeaders.cookie
    delete incomingHeaders.authorization
    delete incomingHeaders.host
    delete incomingHeaders.connection
    delete incomingHeaders['content-length']

    const requestInit: RequestInit & { duplex?: string } = {
      method: event.request.method,
      headers: {
        ...incomingHeaders,
        Authorization: `Bearer ${accessToken}`
      },
      body: event.request.body
    }

    // only add duplex for requests with bodies since it seems to be required
    if (
      event.request.body &&
      (event.request.method === 'POST' ||
        event.request.method === 'PUT' ||
        event.request.method === 'PATCH')
    ) {
      requestInit.duplex = 'half'
    }

    const backendUrl =
      BACKEND_URL_PREFIX + event.url.pathname.slice(AUTH_API_PREFIX.length) + event.url.search

    if (dev) {
      console.log('[auth-api] rewrite from', event.url.pathname, ' to ', backendUrl)
    }

    const proxyResponse = await fetch(backendUrl, requestInit)

    return new Response(proxyResponse.body, {
      status: proxyResponse.status,
      statusText: proxyResponse.statusText,
      headers: proxyResponse.headers
    })
  }

  // handle API proxy for requests starting with /api
  if (event.url.pathname.startsWith(API_PREFIX)) {
    const backendUrl =
      BACKEND_URL_PREFIX + event.url.pathname.slice(API_PREFIX.length) + event.url.search

    if (dev) {
      console.log('[api] rewrite from', event.url.pathname, ' to ', backendUrl)
    }

    const proxyResponse = await fetch(backendUrl, event.request)

    return new Response(proxyResponse.body, {
      status: proxyResponse.status,
      statusText: proxyResponse.statusText,
      headers: proxyResponse.headers
    })
  }

  // continue with all other routes
  const response = await resolve(event)
  return response
}
