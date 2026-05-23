/**
 * useVoiceOrder — Story 12.3: Arabic Voice Ordering
 *
 * Manages mic permission gate, speech capture, and backend transcript parsing.
 *
 * AC1: Permission gate — explains in Arabic before requesting OS permission.
 * AC2: On recognition complete, returns parsed items for confirmation screen.
 * AC3: Low-confidence response returned for caller to route to search.
 *
 * Privacy (NFR-02.7, Egypt Data Protection Law 151/2020):
 *   - Raw audio never stored or transmitted — transcript only.
 *   - Transcript is NOT logged in Sentry or PostHog.
 */
import { useCallback, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import ExpoSpeechRecognitionModule, {
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition'
import { parseVoiceOrder } from '@hamama/api-client'
import type { VoiceParseResponse } from '@hamama/shared-types'
import { useLocationStore } from '../stores/location.store'
import { VOICE_ORDER_MUTATION_KEY } from '../constants/query-keys'

export type VoiceOrderStatus =
  | 'idle'
  | 'requesting_permission'
  | 'listening'
  | 'parsing'
  | 'done'
  | 'error'

export interface UseVoiceOrderReturn {
  status: VoiceOrderStatus
  liveTranscript: string
  /** Populated when status === 'done' */
  parseResult: VoiceParseResponse | null
  /** Start the voice capture flow (shows permission gate if needed) */
  startListening: () => Promise<void>
  /** Cancel ongoing capture and release mic */
  cancelListening: () => void
  /** Reset back to idle so the screen can retry */
  reset: () => void
  /** Error message (Arabic) when status === 'error' */
  errorMessageAr: string | null
}

export function useVoiceOrder(options?: {
  onPermissionDenied?: () => void
}): UseVoiceOrderReturn {
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)

  const [status, setStatus] = useState<VoiceOrderStatus>('idle')
  const [liveTranscript, setLiveTranscript] = useState('')
  const [parseResult, setParseResult] = useState<VoiceParseResponse | null>(null)
  const [errorMessageAr, setErrorMessageAr] = useState<string | null>(null)

  // Hold the final transcript between recognition end and mutation start
  const finalTranscriptRef = useRef('')

  // ─── Speech recognition events ─────────────────────────────────────────────

  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript ?? ''
    setLiveTranscript(text)
    if (event.isFinal) {
      finalTranscriptRef.current = text
    }
  })

  useSpeechRecognitionEvent('end', () => {
    const transcript = finalTranscriptRef.current
    if (transcript && status === 'listening') {
      setStatus('parsing')
      parseMutation.mutate(transcript)
    }
  })

  useSpeechRecognitionEvent('error', (event) => {
    // Only treat non-abort errors as errors
    if (event.error !== 'aborted') {
      setStatus('error')
      setErrorMessageAr('معرفناش نفهم — جرب تكتب')
    }
  })

  // ─── Backend parse mutation ─────────────────────────────────────────────────

  const parseMutation = useMutation<VoiceParseResponse, Error, string>({
    mutationKey: VOICE_ORDER_MUTATION_KEY,
    mutationFn: async (transcript: string) => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return parseVoiceOrder(idToken, transcript, neighborhoodId!)
      // NOTE: transcript is NOT forwarded to Sentry/PostHog (privacy compliance)
    },
    onSuccess: (data) => {
      setParseResult(data)
      setStatus('done')
    },
    onError: () => {
      setStatus('error')
      setErrorMessageAr('حصل مشكله — جرب تاني')
    },
  })

  // ─── Start listening ────────────────────────────────────────────────────────

  const startListening = useCallback(async () => {
    if (!neighborhoodId) return

    setStatus('requesting_permission')
    setLiveTranscript('')
    setParseResult(null)
    setErrorMessageAr(null)
    finalTranscriptRef.current = ''

    // Check current permission state
    const permResult = await ExpoSpeechRecognitionModule.requestPermissionsAsync()

    if (!permResult.granted) {
      setStatus('idle')
      options?.onPermissionDenied?.()
      return
    }

    setStatus('listening')

    ExpoSpeechRecognitionModule.start({
      lang: 'ar-EG',
      interimResults: true,
      maxAlternatives: 1,
      continuous: false,
    })
  }, [neighborhoodId, options])

  // ─── Cancel ────────────────────────────────────────────────────────────────

  const cancelListening = useCallback(() => {
    ExpoSpeechRecognitionModule.abort()
    setStatus('idle')
    setLiveTranscript('')
    finalTranscriptRef.current = ''
  }, [])

  // ─── Reset ─────────────────────────────────────────────────────────────────

  const reset = useCallback(() => {
    setStatus('idle')
    setLiveTranscript('')
    setParseResult(null)
    setErrorMessageAr(null)
    finalTranscriptRef.current = ''
    parseMutation.reset()
  }, [parseMutation])

  return {
    status,
    liveTranscript,
    parseResult,
    startListening,
    cancelListening,
    reset,
    errorMessageAr,
  }
}
