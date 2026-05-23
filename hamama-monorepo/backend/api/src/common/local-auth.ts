export const LOCAL_DEV_TOKEN_PREFIX = 'local-dev-token:'

export interface LocalDevTokenPayload {
  uid: string
  role: string
  neighborhoodId: string
}

export function isLocalMockAuthEnabled(): boolean {
  return process.env['NODE_ENV'] !== 'production' && process.env['LOCAL_AUTH_MODE'] === 'mock'
}

export function getLocalMockOtp(): string {
  return process.env['MOCK_OTP_CODE'] ?? '123456'
}

export function createLocalDevToken(userId: string, role: string, neighborhoodId: string): string {
  return `${LOCAL_DEV_TOKEN_PREFIX}${userId}:${role}:${neighborhoodId}`
}

export function parseLocalDevToken(token: string): LocalDevTokenPayload | null {
  if (!isLocalMockAuthEnabled() || !token.startsWith(LOCAL_DEV_TOKEN_PREFIX)) {
    return null
  }

  const [uid, role, neighborhoodId] = token.slice(LOCAL_DEV_TOKEN_PREFIX.length).split(':')
  if (!uid || !role || !neighborhoodId) {
    return null
  }

  return { uid, role, neighborhoodId }
}