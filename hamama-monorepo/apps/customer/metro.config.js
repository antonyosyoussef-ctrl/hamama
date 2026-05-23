const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const defaultResolveRequest = config.resolver.resolveRequest

const webModuleAliases = {
  react: require.resolve('react', { paths: [__dirname] }),
  'react/jsx-runtime': require.resolve('react/jsx-runtime', { paths: [__dirname] }),
  'react/jsx-dev-runtime': require.resolve('react/jsx-dev-runtime', { paths: [__dirname] }),
  'react-dom': require.resolve('react-dom', { paths: [__dirname] }),
  'react-dom/client': require.resolve('react-dom/client', { paths: [__dirname] }),
  'react-is': require.resolve('react-is', { paths: [__dirname] }),
}

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && webModuleAliases[moduleName]) {
    return {
      type: 'sourceFile',
      filePath: webModuleAliases[moduleName],
    }
  }

  if (process.env.EXPO_PUBLIC_LOCAL_AUTH_MODE === 'mock' && moduleName === 'firebase/auth') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'lib/firebase-auth-local.ts'),
    }
  }

  if (platform === 'web' && moduleName === 'react-native-maps') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'lib/react-native-maps-web.tsx'),
    }
  }

  if (platform === 'web' && moduleName === 'expo-speech-recognition') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'lib/expo-speech-recognition-web.ts'),
    }
  }

  if (platform === 'web' && moduleName === 'zustand/middleware') {
    return {
      type: 'sourceFile',
      filePath: require.resolve('zustand/middleware', { paths: [__dirname] }),
    }
  }

  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform)
  }

  return context.resolveRequest(context, moduleName, platform)
}

module.exports = config