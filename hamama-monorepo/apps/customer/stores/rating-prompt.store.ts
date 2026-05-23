/**
 * Rating Prompt Store — Story 7.2: One-Tap Emoji Rating Flow
 *
 * Tracks which delivered orders have a pending rating prompt and which have been
 * dismissed or submitted. Persisted to AsyncStorage so dismissed state survives
 * app restarts (AC3: no nag loop after dismiss).
 *
 * Prompt lifecycle per orderId:
 *   pending   → shown automatically when customer opens the app
 *   dismissed → sheet closed without rating; never shown again for this order
 *   submitted → rating successfully submitted
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

export type RatingPromptStatus = 'pending' | 'dismissed' | 'submitted'

interface RatingPromptStore {
  /** Map of orderId → prompt status */
  promptsByOrderId: Record<string, RatingPromptStatus>

  /**
   * Called when an order transitions to `delivered`.
   * Adds a `pending` entry only if this order has no existing record.
   */
  enqueuePendingRating: (orderId: string) => void

  /**
   * Customer dismissed the sheet without rating.
   * AC3: The prompt must not reappear for this order.
   */
  dismissRating: (orderId: string) => void

  /**
   * Rating submitted successfully.
   * Marks the order as submitted so the prompt no longer appears.
   */
  markRatingSubmitted: (orderId: string) => void

  /**
   * Returns the first orderId whose status is `pending`, or null if none.
   * Used by the app shell to decide whether to show the bottom sheet.
   */
  nextPendingOrderId: () => string | null
}

export const useRatingPromptStore = create<RatingPromptStore>()(
  persist(
    (set, get) => ({
      promptsByOrderId: {},

      enqueuePendingRating: (orderId) => {
        set((state) => {
          // Do not overwrite an existing dismissed or submitted entry
          if (state.promptsByOrderId[orderId]) return state
          return {
            promptsByOrderId: { ...state.promptsByOrderId, [orderId]: 'pending' },
          }
        })
      },

      dismissRating: (orderId) => {
        set((state) => ({
          promptsByOrderId: { ...state.promptsByOrderId, [orderId]: 'dismissed' },
        }))
      },

      markRatingSubmitted: (orderId) => {
        set((state) => ({
          promptsByOrderId: { ...state.promptsByOrderId, [orderId]: 'submitted' },
        }))
      },

      nextPendingOrderId: () => {
        const map = get().promptsByOrderId
        const entry = Object.entries(map).find(([, status]) => status === 'pending')
        return entry ? entry[0] : null
      },
    }),
    {
      name: 'hamama-rating-prompts',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
)
