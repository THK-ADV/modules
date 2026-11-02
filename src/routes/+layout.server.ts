import { getUser, getUserInfo, getValidAccessToken } from '#lib/server/auth.js'
import { getSidebarState } from '#lib/stores/sidebar-state.js'
import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = async ({ cookies, fetch }) => {
  const accessToken = await getValidAccessToken(cookies, fetch)
  const sidebarOpen = getSidebarState(cookies)

  if (accessToken) {
    const user = await getUser(accessToken, fetch)
    const userInfo = await getUserInfo(fetch)
    return { isAuthenticated: true, user, userInfo, sidebarOpen }
  }

  return { isAuthenticated: false, user: undefined, userInfo: undefined, sidebarOpen }
}
