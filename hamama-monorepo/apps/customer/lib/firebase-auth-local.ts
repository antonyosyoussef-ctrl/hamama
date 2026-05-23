import AsyncStorage from '@react-native-async-storage/async-storage'

const LOCAL_TOKEN_KEY = 'hamama.localAuthToken'
const LOCAL_DEV_TOKEN_PREFIX = 'local-dev-token:'

type LocalUser = {
  uid: string
  displayName: string | null
  metadata: { lastSignInTime: string }
  getIdToken: () => Promise<string>
}

type LocalAuth = {
  currentUser: LocalUser | null
}

type AuthListener = (user: LocalUser | null) => void

const auth: LocalAuth = { currentUser: null }
const listeners = new Set<AuthListener>()

function userFromToken(token: string): LocalUser {
  const [, userId, role] = token.split(':')

  return {
    uid: userId ?? 'local-user',
    displayName: role === 'customer' ? 'عميل حمامة' : 'مستخدم حمامة',
    metadata: { lastSignInTime: new Date().toISOString() },
    getIdToken: async () => token,
  }
}

function notify(): void {
  for (const listener of listeners) {
    listener(auth.currentUser)
  }
}

async function loadStoredUser(): Promise<LocalUser | null> {
  const token = await AsyncStorage.getItem(LOCAL_TOKEN_KEY)
  if (!token?.startsWith(LOCAL_DEV_TOKEN_PREFIX)) {
    return null
  }

  return userFromToken(token)
}

export function getAuth(): LocalAuth {
  return auth
}

export function onAuthStateChanged(
  _auth: LocalAuth,
  listener: AuthListener,
): () => void {
  listeners.add(listener)
  loadStoredUser()
    .then((user) => {
      auth.currentUser = user
      listener(user)
    })
    .catch(() => listener(null))

  return () => {
    listeners.delete(listener)
  }
}

export async function signInWithCustomToken(
  _auth: LocalAuth,
  customToken: string,
): Promise<{ user: LocalUser }> {
  if (!customToken.startsWith(LOCAL_DEV_TOKEN_PREFIX)) {
    throw new Error('Local auth mock expected a local-dev-token')
  }

  await AsyncStorage.setItem(LOCAL_TOKEN_KEY, customToken)
  auth.currentUser = userFromToken(customToken)
  notify()

  return { user: auth.currentUser }
}

export async function signOut(_auth: LocalAuth): Promise<void> {
  await AsyncStorage.removeItem(LOCAL_TOKEN_KEY)
  auth.currentUser = null
  notify()
}