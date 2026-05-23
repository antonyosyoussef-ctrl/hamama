import React, { forwardRef, useImperativeHandle, useState } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'

export const PROVIDER_GOOGLE = 'google'

export type Region = {
  latitude: number
  longitude: number
  latitudeDelta: number
  longitudeDelta: number
}

type MapViewProps = {
  children?: React.ReactNode
  initialRegion?: Region
  style?: StyleProp<ViewStyle>
}

type MarkerProps = {
  coordinate: { latitude: number; longitude: number }
  title?: string
}

const MapView = forwardRef(function MapViewWeb(
  { children, initialRegion, style }: MapViewProps,
  ref: React.Ref<{ animateToRegion: (region: Region) => void }>,
) {
  const [region, setRegion] = useState(initialRegion)

  useImperativeHandle(ref, () => ({
    animateToRegion(nextRegion: Region) {
      setRegion(nextRegion)
    },
  }))

  return (
    <View style={[styles.map, style]}>
      <Text style={styles.title}>خريطة الموقع</Text>
      {region && (
        <Text style={styles.coordinates}>
          {region.latitude.toFixed(5)}, {region.longitude.toFixed(5)}
        </Text>
      )}
      {children}
    </View>
  )
})

export function Marker({ coordinate, title }: MarkerProps) {
  return (
    <View style={styles.marker}>
      <View style={styles.pin} />
      <Text style={styles.markerText}>{title ?? `${coordinate.latitude}, ${coordinate.longitude}`}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  map: {
    alignItems: 'center',
    backgroundColor: '#E8F2EF',
    justifyContent: 'center',
    minHeight: 360,
    overflow: 'hidden',
  },
  title: {
    color: '#24524A',
    fontFamily: 'Tajawal_700Bold',
    fontSize: 20,
    textAlign: 'center',
  },
  coordinates: {
    color: '#46645F',
    fontFamily: 'Tajawal_400Regular',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  marker: {
    alignItems: 'center',
    marginTop: 18,
    paddingHorizontal: 16,
  },
  pin: {
    backgroundColor: '#1A8F7A',
    borderColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 3,
    height: 20,
    width: 20,
  },
  markerText: {
    color: '#24524A',
    fontFamily: 'Tajawal_400Regular',
    fontSize: 13,
    marginTop: 8,
    textAlign: 'center',
  },
})

export default MapView