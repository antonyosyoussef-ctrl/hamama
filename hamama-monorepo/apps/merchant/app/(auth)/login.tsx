import { View, Text, StyleSheet } from 'react-native'

// Placeholder screen — implemented in Story 2.1 (OTP phone registration)
export default function LoginScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hamama Merchant</Text>
      <Text style={styles.subtitle}>Login placeholder — Story 2.1</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
  },
})
