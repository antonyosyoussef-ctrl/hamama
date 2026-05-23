/**
 * GPS Picker Modal Screen — Story 3.1 AC4
 *
 * Modal screen mounting the GPSLocationPicker component.
 * Accessible from home screen via NeighborhoodHeader tap.
 *
 * Expo Router modal: back button / swipe-down dismisses.
 */
import React from 'react'
import { useRouter } from 'expo-router'
import { GPSLocationPicker } from '../../components/GPSLocationPicker'

export default function GpsPickerScreen() {
  const router = useRouter()

  function handleDismiss() {
    router.back()
  }

  return <GPSLocationPicker onDismiss={handleDismiss} />
}
