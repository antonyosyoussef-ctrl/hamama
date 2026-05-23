/**
 * Referral Store — Story 7.3: Referral Link Generation & Auto-Apply
 *
 * Persists a pending referral code that was captured from a deep link
 * (hamama-customer://ref/:code) before or during registration.
 *
 * The code is cleared after it has been successfully attributed to the user.
 */
import { create } from 'zustand'
import AsyncStorage from '@react-native-async-storage/async-storage'

const REFERRAL_CODE_STORAGE_KEY = '@hamama/pending_referral_code'

interface ReferralStoreState {
  pendingCode: string | null
  /** Load the persisted code from AsyncStorage on app start */
  loadFromStorage: () => Promise<void>
  /** Save a captured code from a deep link */
  setPendingCode: (code: string) => Promise<void>
  /** Clear the code after it has been applied */
  clearPendingCode: () => Promise<void>
}

export const useReferralStore = create<ReferralStoreState>((set) => ({
  pendingCode: null,

  loadFromStorage: async () => {
    try {
      const stored = await AsyncStorage.getItem(REFERRAL_CODE_STORAGE_KEY)
      if (stored) {
        set({ pendingCode: stored })
      }
    } catch {
      // Storage read failure is non-fatal
    }
  },

  setPendingCode: async (code: string) => {
    try {
      await AsyncStorage.setItem(REFERRAL_CODE_STORAGE_KEY, code)
      set({ pendingCode: code })
    } catch {
      // Storage write failure is non-fatal — code still lives in memory for this session
      set({ pendingCode: code })
    }
  },

  clearPendingCode: async () => {
    try {
      await AsyncStorage.removeItem(REFERRAL_CODE_STORAGE_KEY)
    } catch {
      // Non-fatal
    }
    set({ pendingCode: null })
  },
}))
