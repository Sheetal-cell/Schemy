import { apiRequest, buildUrl } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import type { AuthSessionResponse } from '@/api/schema'

const WELCOMED_KEY = 'sg_auth_welcomed'

export async function fetchAuthSession(signal?: AbortSignal): Promise<AuthSessionResponse> {
  return apiRequest<AuthSessionResponse>(API_ENDPOINTS.authMe, {
    signal,
    timeoutMs: 8000,
  })
}

export function getGoogleLoginUrl(): string {
  return buildUrl(API_ENDPOINTS.authGoogleLogin)
}

/** Clears non-PII session welcome flag right before starting OAuth redirect. */
export function startGoogleLoginRedirect(): void {
  try {
    sessionStorage.removeItem(WELCOMED_KEY)
  } catch {
    // Ignore storage restriction
  }
  window.location.assign(getGoogleLoginUrl())
}

export function clearWelcomeSessionFlag(): void {
  try {
    sessionStorage.removeItem(WELCOMED_KEY)
  } catch {
    // Ignore storage restriction
  }
}

export function consumeShouldShowWelcome(): boolean {
  try {
    if (sessionStorage.getItem(WELCOMED_KEY) === '1') {
      return false
    }
    sessionStorage.setItem(WELCOMED_KEY, '1')
    return true
  } catch {
    return false
  }
}

export async function logoutSession(): Promise<{ logged_out: boolean }> {
  return apiRequest<{ logged_out: boolean }>(API_ENDPOINTS.authLogout, {
    method: 'POST',
  })
}
