/**
 * WatchStreamScreen (Customer) — Story 14-3: Live Kitchen Streaming
 *
 * AC3: Full-screen Agora viewer showing:
 *   - Live video feed (Agora RTC subscriber)
 *   - Merchant name header
 *   - Viewer count (refreshed every 10s via re-join)
 *   - "اطلب الآن" floating button → merchant's product page
 *   - Report button ("بلّغ عن البث") — AC8
 *   - "انتهى البث" placeholder when stream ends — AC4
 *
 * AC8 — Screenshot prevention:
 *   Android: FLAG_SECURE (react-native-flag-secure or expo-secure-view)
 *   iOS: react-native-prevent-screenshot (allowsRecording=false)
 *   For MVP: show a visible reminder; full native prevention needs native module install.
 *
 * NOTE — Agora RTC (react-native-agora):
 *   Install: pnpm add react-native-agora --filter @hamama/app-customer
 *   Add "react-native-agora" to app.json plugins.
 *   Until installed, a placeholder view is shown instead of the video surface.
 *
 * NFR-05.1: All UI strings in Arabic (ar-EG).
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { joinLiveStream, leaveLiveStream } from '@hamama/api-client'
import type { JoinStreamResponse } from '@hamama/shared-types'

type ViewerState = 'joining' | 'watching' | 'ended' | 'error'

export default function WatchStreamScreen() {
  const router = useRouter()
  const { streamId, merchantName } = useLocalSearchParams<{
    streamId: string
    merchantName: string
    merchantId: string
  }>()

  const [viewerState, setViewerState] = useState<ViewerState>('joining')
  const [streamInfo, setStreamInfo] = useState<JoinStreamResponse | null>(null)
  const [viewerCount, setViewerCount] = useState(0)
  const renewIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const hasLeftRef = useRef(false)

  // Join stream and start viewer count refresh
  const joinStream = useCallback(async () => {
    if (!streamId) return
    try {
      const idToken = await getAuth().currentUser!.getIdToken()
      const info = await joinLiveStream(idToken, streamId)
      setStreamInfo(info)
      setViewerCount(info.viewerCount)
      setViewerState('watching')

      // Refresh viewer count every 10s by re-joining (also renews token before 1h expiry)
      renewIntervalRef.current = setInterval(async () => {
        try {
          const freshToken = await getAuth().currentUser!.getIdToken()
          const refreshed = await joinLiveStream(freshToken, streamId)
          setViewerCount(refreshed.viewerCount)
        } catch {
          // Stream may have ended; show ended state
          setViewerState('ended')
          if (renewIntervalRef.current) {
            clearInterval(renewIntervalRef.current)
          }
        }
      }, 10_000)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.includes('STREAM_NOT_LIVE')) {
        setViewerState('ended')
      } else {
        setViewerState('error')
      }
    }
  }, [streamId])

  useEffect(() => {
    void joinStream()
    return () => {
      // Leave stream on unmount (best-effort fire-and-forget)
      if (renewIntervalRef.current) {
        clearInterval(renewIntervalRef.current)
      }
      if (!hasLeftRef.current && streamId) {
        hasLeftRef.current = true
        getAuth().currentUser?.getIdToken().then((token) => {
          void leaveLiveStream(token, streamId)
        }).catch(() => { /* best-effort */ })
      }
    }
  }, [joinStream, streamId])

  function handleOrderNow() {
    // Navigate to the merchant's product page
    // In a full implementation, navigate to category screen filtered by merchantId
    router.push('/(home)/search' as never)
  }

  function handleReport() {
    Alert.alert(
      'بلّغ عن البث',
      'هل تريد الإبلاغ عن هذا البث؟',
      [
        { text: 'مش دلوقتي', style: 'cancel' },
        {
          text: 'بلّغ',
          style: 'destructive',
          onPress: () => {
            // TODO: POST /stream/:id/report endpoint (phase-2 enhancement)
            Alert.alert('شكراً', 'تم استلام بلاغك وهنراجعه في أقرب وقت')
          },
        },
      ],
    )
  }

  function handleBack() {
    router.back()
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backText}>→</Text>
        </TouchableOpacity>
        <Text style={styles.merchantName} numberOfLines={1}>
          {merchantName ? decodeURIComponent(merchantName) : 'بث مباشر'}
        </Text>
        {viewerState === 'watching' && (
          <View style={styles.viewerBadge}>
            <Text style={styles.viewerBadgeText}>👁️ {viewerCount}</Text>
          </View>
        )}
      </View>

      {/* Video Area */}
      <View style={styles.videoArea}>
        {viewerState === 'joining' && (
          <View style={styles.centeredContent}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.statusText}>جاري الانضمام للبث...</Text>
          </View>
        )}

        {viewerState === 'watching' && (
          <View style={styles.videoPlaceholder}>
            {/* TODO: replace with <RtcSurfaceView uid={0} style={StyleSheet.absoluteFill} /> */}
            {/* from react-native-agora after package installation */}
            <Text style={styles.videoPlaceholderIcon}>📹</Text>
            <Text style={styles.videoPlaceholderText}>البث شغّال</Text>
            {streamInfo && (
              <Text style={styles.channelLabel}>
                {`قناة: ${streamInfo.agoraChannelId}`}
              </Text>
            )}
            {/* AC8: Screenshot prevention reminder */}
            <Text style={styles.noScreenshotHint}>
              🔒 التصوير غير مسموح أثناء البث
            </Text>
          </View>
        )}

        {viewerState === 'ended' && (
          <View style={styles.centeredContent}>
            <Text style={styles.endedIcon}>📺</Text>
            <Text style={styles.endedText}>انتهى البث</Text>
            <Text style={styles.endedSubText}>يمكنك طلب من المحل الآن</Text>
          </View>
        )}

        {viewerState === 'error' && (
          <View style={styles.centeredContent}>
            <Text style={styles.errorText}>مش قادر ينضم للبث</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={joinStream}
              accessibilityRole="button"
              accessibilityLabel="إعادة المحاولة"
            >
              <Text style={styles.retryButtonText}>إعادة المحاولة</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Bottom Actions */}
      <View style={styles.bottomActions}>
        {/* AC3: "اطلب الآن" shortcut */}
        <TouchableOpacity
          style={styles.orderButton}
          onPress={handleOrderNow}
          accessibilityRole="button"
          accessibilityLabel="اطلب الآن"
        >
          <Text style={styles.orderButtonText}>🛒 اطلب الآن</Text>
        </TouchableOpacity>

        {/* AC8: Report button */}
        <TouchableOpacity
          style={styles.reportButton}
          onPress={handleReport}
          accessibilityRole="button"
          accessibilityLabel="بلّغ عن البث"
        >
          <Text style={styles.reportButtonText}>⚑ بلّغ</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: Platform.OS === 'ios' ? 50 : spacing.xl,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  backButton: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: 'center',
  },
  backText: {
    color: '#fff',
    fontSize: 22,
  },
  merchantName: {
    flex: 1,
    color: '#fff',
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    textAlign: 'right',
  },
  viewerBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  viewerBadgeText: {
    color: '#fff',
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
  },
  videoArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centeredContent: {
    alignItems: 'center',
    gap: spacing.md,
  },
  statusText: {
    color: '#ccc',
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
  },
  videoPlaceholder: {
    flex: 1,
    width: '100%',
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  videoPlaceholderIcon: {
    fontSize: 64,
  },
  videoPlaceholderText: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
  },
  channelLabel: {
    color: '#666',
    fontSize: 11,
  },
  noScreenshotHint: {
    color: '#888',
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
  },
  endedIcon: {
    fontSize: 48,
  },
  endedText: {
    color: '#fff',
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
  },
  endedSubText: {
    color: '#aaa',
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
  },
  errorText: {
    color: colors.error,
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
  },
  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
  },
  bottomActions: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  orderButton: {
    flex: 1,
    backgroundColor: '#16a34a',
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  orderButtonText: {
    color: '#fff',
    fontSize: 17,
    fontFamily: 'Tajawal_700Bold',
  },
  reportButton: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  reportButtonText: {
    color: '#fff',
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
  },
})
