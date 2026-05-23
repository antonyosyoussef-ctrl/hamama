import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useDriverAssignment } from '../../hooks/useDriverAssignment'
import { AssignmentCard } from '../../components/AssignmentCard'
import type { DriverAssignmentEvent } from '@hamama/shared-types'

/**
 * Driver Home Screen — Story 6.1: Driver Assignment & Multi-Stop Route Display
 *
 * Listens for driver:new_assignment events via useDriverAssignment.
 * Shows AssignmentCard modal on incoming assignment.
 * On قبول: navigates to route screen with the DriverRoute payload.
 */
export default function DriverHomeScreen() {
  const router = useRouter()
  const { state, accept, ignore } = useDriverAssignment()

  const handleAccept = async () => {
    const route = await accept()
    if (route) {
      router.push({
        pathname: '/(home)/route',
        params: { route: JSON.stringify(route) },
      })
    }
  }

  // Resolve assignment event from state for the card
  const assignmentEvent: DriverAssignmentEvent | null =
    state.status === 'pending' || state.status === 'accepting' || state.status === 'error'
      ? (state as { event: DriverAssignmentEvent }).event ?? null
      : null

  return (
    <View style={styles.container}>
      <Text style={styles.icon}>🕊️</Text>
      <Text style={styles.title}>أهلاً بيك في حمامة!</Text>
      <Text style={styles.subtitle}>
        في انتظار أوردر جديد...{'\n'}
        هتظهرلك بطاقة التأكيد لما يوصلك طلب
      </Text>

      {/* Full-screen assignment card */}
      {assignmentEvent && (
        <AssignmentCard
          event={assignmentEvent}
          status={state.status === 'error' ? 'error' : state.status as 'pending' | 'accepting'}
          errorMessage={state.status === 'error' ? state.message : undefined}
          onAccept={() => void handleAccept()}
          onIgnore={ignore}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  icon: {
    fontSize: 72,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 26,
  },
})
