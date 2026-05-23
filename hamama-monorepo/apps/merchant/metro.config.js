const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const defaultResolveRequest = config.resolver.resolveRequest

// Build alias map defensively — only include modules that actually resolve
// from this app's directory (otherwise metro-config's require() throws and
// triggers a fallback to import() which fails on Windows paths with non-ASCII chars).
const aliasNames = [
  'react',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
  'react-dom',
  'react-dom/client',
  'react-is',
]

const webModuleAliases = {}
for (const name of aliasNames) {
  try {
    webModuleAliases[name] = require.resolve(name, { paths: [__dirname] })
  } catch {
    // Module not installed in this app — skip aliasing
  }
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

  // expo-sqlite has no web implementation — alias to in-memory shim
  if (platform === 'web' && moduleName === 'expo-sqlite') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'lib/expo-sqlite-web.ts'),
    }
  }

  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform)
  }

  return context.resolveRequest(context, moduleName, platform)
}

module.exports = config
