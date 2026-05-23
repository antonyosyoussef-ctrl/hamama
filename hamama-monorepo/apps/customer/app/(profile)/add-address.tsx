/**
 * Add Address Screen — Story 3.2 AC1
 *
 * Two-phase flow:
 *   Phase 1: GPS map (GPSLocationPicker in picker mode)
 *   Phase 2: Label selection + save
 *
 * UX pattern: single-field-per-screen, RTL Arabic.
 * NFR-05.3: Minimum touch target 48dp.
 *
 * Route: /(profile)/add-address  (modal presentation)
 */
import React, { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { saveCustomerAddress } from '@hamama/api-client'
import { GPSLocationPicker, type ConfirmedLocation } from '../../components/GPSLocationPicker'
import { ADDRESS_KEYS } from '../../constants/query-keys'

const LABEL_PILLS = ['المنزل', 'العمل', 'أخرى']

type Phase = 'map' | 'label'

export default function AddAddressScreen() {
  const router = useRouter()
  const queryClient = useQueryClient()

  const [phase, setPhase] = useState<Phase>('map')
  const [confirmedLocation, setConfirmedLocation] = useState<ConfirmedLocation | null>(null)
  const [selectedLabel, setSelectedLabel] = useState<string>('')
  const [customLabel, setCustomLabel] = useState<string>('')
  const [saving, setSaving] = useState(false)

  // Phase 1: GPS confirmed → move to label phase
  function handleLocationConfirmed(data: ConfirmedLocation) {
    setConfirmedLocation(data)
    setPhase('label')
  }

  // Phase 2: Save address
  async function handleSave() {
    if (!confirmedLocation) return

    const label = selectedLabel === 'أخرى' ? customLabel.trim() : selectedLabel
    if (!label) {
      Alert.alert('تنبيه', 'من فضلك اختار أو اكتب اسم للعنوان')
      return
    }

    setSaving(true)
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      await saveCustomerAddress(idToken, {
        lat: confirmedLocation.lat,
        lng: confirmedLocation.lng,
        neighborhoodId: confirmedLocation.neighborhoodId,
        label,
        isDefault: false,
      })
      void queryClient.invalidateQueries({ queryKey: ADDRESS_KEYS.list })
      router.back()
    } catch {
      Alert.alert('خطأ', 'مش قادر نحفظ العنوان دلوقتي، حاول تاني')
    } finally {
      setSaving(false)
    }
  }

  // Phase 1: Full-screen map
  if (phase === 'map') {
    return (
      <GPSLocationPicker
        onDismiss={() => router.back()}
        onConfirmLocation={handleLocationConfirmed}
      />
    )
  }

  // Phase 2: Label selection
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => setPhase('map')}
            accessibilityRole="button"
            accessibilityLabel="رجوع للخريطة"
          >
            <Text style={styles.backText}>→</Text>
          </TouchableOpacity>
          <Text style={styles.title}>اسم العنوان</Text>
        </View>

        {/* Neighborhood info */}
        {confirmedLocation && (
          <View style={styles.neighborhoodCard}>
            <Text style={styles.neighborhoodIcon}>📍</Text>
            <Text style={styles.neighborhoodText}>{confirmedLocation.displayNameAr}</Text>
          </View>
        )}

        {/* Label pills */}
        <Text style={styles.sectionLabel}>اختار نوع العنوان</Text>
        <View style={styles.pillRow}>
          {LABEL_PILLS.map((pill) => (
            <TouchableOpacity
              key={pill}
              style={[styles.pill, selectedLabel === pill && styles.pillActive]}
              onPress={() => {
                setSelectedLabel(pill)
                if (pill !== 'أخرى') setCustomLabel('')
              }}
              accessibilityRole="button"
              accessibilityLabel={pill}
            >
              <Text style={[styles.pillText, selectedLabel === pill && styles.pillTextActive]}>
                {pill}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Custom label input — shown only when "أخرى" selected */}
        {selectedLabel === 'أخرى' && (
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="مثال: بيت والدي"
              placeholderTextColor={colors.textSecondary}
              value={customLabel}
              onChangeText={setCustomLabel}
              textAlign="right"
              autoFocus
              maxLength={40}
              accessibilityLabel="اسم العنوان"
            />
          </View>
        )}

        {/* Save button */}
        <TouchableOpacity
          style={[styles.saveBtn, (!selectedLabel || saving) && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={!selectedLabel || saving}
          accessibilityRole="button"
          accessibilityLabel="حفظ العنوان"
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>حفظ العنوان</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  backBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    fontSize: 24,
    color: colors.text,
  },
  title: {
    flex: 1,
    fontFamily: 'Tajawal_700Bold',
    fontSize: 20,
    color: colors.text,
    textAlign: 'right',
  },
  neighborhoodCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  neighborhoodIcon: {
    fontSize: 18,
  },
  neighborhoodText: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 14,
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  sectionLabel: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 15,
    color: colors.text,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  pillRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  pill: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 24,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    minHeight: 40,
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: colors.primary,
  },
  pillText: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 14,
    color: colors.primary,
  },
  pillTextActive: {
    color: '#fff',
  },
  inputWrapper: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  input: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    height: 52,
    fontFamily: 'Tajawal_400Regular',
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 52,
    marginHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 16,
    color: '#fff',
  },
})
