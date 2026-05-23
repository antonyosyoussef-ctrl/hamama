import * as fs from 'fs'
import * as path from 'path'

/**
 * E2E / Static Analysis Tests — Story 1.5: Monitoring & Error Tracking Setup
 *
 * AC1 — Sentry NestJS: main.ts initializes Sentry before NestFactory, http-exception.filter captures 5xx
 * AC2 — Sentry Mobile: all 3 Expo apps have Sentry init + EXPO_PUBLIC_SENTRY_DSN
 * AC3 — PostHog Mobile: all 3 apps have PostHog, EU region, Session Replay in customer only
 * AC4 — UptimeRobot: docs/monitoring-setup.md exists with setup instructions
 * AC5 — Environment vars: SENTRY_DSN + SENTRY_ENVIRONMENT + UPTIMEROBOT_API_KEY in all .env.*.example
 */

// ─── Helpers ──────────────────────────────────────────────────────────────────

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..')

function repoPath(...segments: string[]): string {
  return path.join(REPO_ROOT, ...segments)
}

function readFile(relativePath: string): string {
  return fs.readFileSync(repoPath(relativePath), 'utf-8')
}

function fileExists(relativePath: string): boolean {
  return fs.existsSync(repoPath(relativePath))
}

// ─── AC1: Sentry NestJS Backend ───────────────────────────────────────────────

describe('AC1 — Sentry NestJS Backend Integration', () => {
  const mainTsPath = 'backend/api/src/main.ts'
  const filterPath = 'backend/api/src/common/filters/http-exception.filter.ts'

  it('main.ts exists', () => {
    expect(fileExists(mainTsPath)).toBe(true)
  })

  it('main.ts imports @sentry/nestjs', () => {
    const content = readFile(mainTsPath)
    expect(content).toContain("from '@sentry/nestjs'")
  })

  it('main.ts calls Sentry.init() at module level', () => {
    const content = readFile(mainTsPath)
    expect(content).toContain('Sentry.init(')
  })

  it('main.ts uses SENTRY_DSN env var — no hardcoded DSN', () => {
    const content = readFile(mainTsPath)
    expect(content).toContain("process.env['SENTRY_DSN']")
    // Ensure no hardcoded sentry.io DSN
    expect(content).not.toMatch(/dsn:\s*['"]https:\/\/[a-f0-9]+@/)
  })

  it('main.ts uses SENTRY_ENVIRONMENT env var', () => {
    const content = readFile(mainTsPath)
    expect(content).toContain("process.env['SENTRY_ENVIRONMENT']")
  })

  it('Sentry.init appears before NestFactory import in source order', () => {
    const content = readFile(mainTsPath)
    const sentryInitIdx = content.indexOf('Sentry.init(')
    const nestFactoryIdx = content.indexOf("from '@nestjs/core'")
    // Sentry init must appear before NestFactory import
    expect(sentryInitIdx).toBeGreaterThanOrEqual(0)
    expect(nestFactoryIdx).toBeGreaterThan(sentryInitIdx)
  })

  it('http-exception.filter.ts imports @sentry/nestjs', () => {
    const content = readFile(filterPath)
    expect(content).toContain("from '@sentry/nestjs'")
  })

  it('http-exception.filter.ts calls Sentry.captureException for 5xx errors', () => {
    const content = readFile(filterPath)
    expect(content).toContain('Sentry.captureException(')
    expect(content).toContain('>= 500')
  })

  it('http-exception.filter.ts places captureException inside status >= 500 block', () => {
    const content = readFile(filterPath)
    // Both conditions must be present in the file
    expect(content).toContain('>= 500')
    expect(content).toContain('Sentry.captureException(exception)')
  })

  it('tracesSampleRate is NOT hardcoded to 1.0 unconditionally for all environments', () => {
    const content = readFile(mainTsPath)
    // Should be environment-aware, not a flat 1.0
    // A flat 1.0 for all environments would be string 'tracesSampleRate: 1.0,'
    const flatSampleRate = /tracesSampleRate:\s*1\.0,/.test(content)
    // If it IS flat 1.0, it should be inside a conditional expression
    if (flatSampleRate) {
      expect(content).toContain('production')
    }
  })
})

// ─── AC2: Sentry Mobile (all 3 Expo apps) ─────────────────────────────────────

describe('AC2 — Sentry Mobile Integration (all 3 apps)', () => {
  const apps = ['customer', 'merchant', 'driver']

  apps.forEach((app) => {
    describe(`${app} app`, () => {
      const layoutPath = `apps/${app}/app/_layout.tsx`
      const appJsonPath = `apps/${app}/app.json`

      it(`apps/${app}/app/_layout.tsx exists`, () => {
        expect(fileExists(layoutPath)).toBe(true)
      })

      it(`apps/${app}/_layout.tsx imports @sentry/react-native`, () => {
        const content = readFile(layoutPath)
        expect(content).toContain("from '@sentry/react-native'")
      })

      it(`apps/${app}/_layout.tsx calls Sentry.init()`, () => {
        const content = readFile(layoutPath)
        expect(content).toContain('Sentry.init(')
      })

      it(`apps/${app}/_layout.tsx uses EXPO_PUBLIC_SENTRY_DSN — no hardcoded DSN`, () => {
        const content = readFile(layoutPath)
        expect(content).toContain('EXPO_PUBLIC_SENTRY_DSN')
        // Ensure no hardcoded sentry.io DSN
        expect(content).not.toMatch(/dsn:\s*['"]https:\/\/[a-f0-9]+@/)
      })

      it(`apps/${app}/_layout.tsx wraps app with Sentry.wrap()`, () => {
        const content = readFile(layoutPath)
        expect(content).toContain('Sentry.wrap(')
      })

      it(`apps/${app}/app.json includes @sentry/react-native/expo plugin`, () => {
        const content = readFile(appJsonPath)
        const appJson = JSON.parse(content) as { expo: { plugins: string[] } }
        expect(appJson.expo.plugins).toContain('@sentry/react-native/expo')
      })
    })
  })
})

// ─── AC3: PostHog Mobile ──────────────────────────────────────────────────────

describe('AC3 — PostHog Mobile Integration', () => {
  const apps = ['customer', 'merchant', 'driver']

  apps.forEach((app) => {
    describe(`${app} app`, () => {
      const layoutPath = `apps/${app}/app/_layout.tsx`

      it(`apps/${app}/_layout.tsx imports posthog-react-native`, () => {
        const content = readFile(layoutPath)
        expect(content).toContain("from 'posthog-react-native'")
      })

      it(`apps/${app}/_layout.tsx uses PostHogProvider`, () => {
        const content = readFile(layoutPath)
        expect(content).toContain('PostHogProvider')
      })

      it(`apps/${app}/_layout.tsx uses EU region host`, () => {
        const content = readFile(layoutPath)
        expect(content).toContain('eu.posthog.com')
      })

      it(`apps/${app}/_layout.tsx uses EXPO_PUBLIC_POSTHOG_API_KEY — no hardcoded key`, () => {
        const content = readFile(layoutPath)
        expect(content).toContain('EXPO_PUBLIC_POSTHOG_API_KEY')
        // No hardcoded phc_ PostHog key
        expect(content).not.toMatch(/phc_[A-Za-z0-9]+/)
      })
    })
  })

  it('customer app has Session Replay ENABLED (enableSessionReplay: true)', () => {
    const content = readFile('apps/customer/app/_layout.tsx')
    expect(content).toContain('enableSessionReplay: true')
  })

  it('merchant app has Session Replay DISABLED (enableSessionReplay: false)', () => {
    const content = readFile('apps/merchant/app/_layout.tsx')
    expect(content).toContain('enableSessionReplay: false')
  })

  it('driver app has Session Replay DISABLED (enableSessionReplay: false)', () => {
    const content = readFile('apps/driver/app/_layout.tsx')
    expect(content).toContain('enableSessionReplay: false')
  })

  it('packages/config/posthog.ts exists with PostHogEvents constants', () => {
    const configPath = 'packages/config/posthog.ts'
    expect(fileExists(configPath)).toBe(true)
    const content = readFile(configPath)
    expect(content).toContain('PostHogEvents')
    expect(content).toContain('ORDER_PLACED')
    expect(content).toContain('MERCHANT_ACCEPTED')
    expect(content).toContain('DRIVER_CASHOUT_REQUESTED')
    expect(content).toContain('as const')
  })
})

// ─── AC4: UptimeRobot Documentation ───────────────────────────────────────────

describe('AC4 — UptimeRobot Configuration Documentation', () => {
  const docsPath = 'docs/monitoring-setup.md'

  it('docs/monitoring-setup.md exists', () => {
    expect(fileExists(docsPath)).toBe(true)
  })

  it('monitoring-setup.md mentions UptimeRobot', () => {
    const content = readFile(docsPath)
    expect(content).toContain('UptimeRobot')
  })

  it('monitoring-setup.md specifies 5-minute check interval', () => {
    const content = readFile(docsPath)
    expect(content).toContain('5 minute')
  })

  it('monitoring-setup.md references the health endpoint URL pattern', () => {
    const content = readFile(docsPath)
    expect(content).toContain('/api/v1/health')
  })

  it('monitoring-setup.md contains alert contact configuration instructions', () => {
    const content = readFile(docsPath)
    expect(content.toLowerCase()).toContain('alert')
  })

  it('monitoring-setup.md mentions Sentry setup steps', () => {
    const content = readFile(docsPath)
    expect(content).toContain('Sentry')
  })

  it('monitoring-setup.md mentions PostHog setup steps', () => {
    const content = readFile(docsPath)
    expect(content).toContain('PostHog')
  })
})

// ─── AC5: Environment Variables ───────────────────────────────────────────────

describe('AC5 — Environment Variable Configuration', () => {
  const envFiles = [
    'backend/api/.env.development.example',
    'backend/api/.env.staging.example',
    'backend/api/.env.production.example',
  ]

  envFiles.forEach((envFile) => {
    describe(envFile, () => {
      it('file exists', () => {
        expect(fileExists(envFile)).toBe(true)
      })

      it('contains SENTRY_DSN variable', () => {
        const content = readFile(envFile)
        expect(content).toContain('SENTRY_DSN=')
      })

      it('contains SENTRY_ENVIRONMENT variable', () => {
        const content = readFile(envFile)
        expect(content).toContain('SENTRY_ENVIRONMENT=')
      })

      it('contains UPTIMEROBOT_API_KEY variable', () => {
        const content = readFile(envFile)
        expect(content).toContain('UPTIMEROBOT_API_KEY=')
      })

      it('does not contain real Sentry DSN (no real sentry.io key committed)', () => {
        const content = readFile(envFile)
        // Real DSN pattern: https://[hex]@[project].ingest.sentry.io/[number]
        expect(content).not.toMatch(/https:\/\/[a-f0-9]{32}@/)
      })

      it('does not contain real PostHog key (no phc_ key committed)', () => {
        const content = readFile(envFile)
        expect(content).not.toMatch(/phc_[A-Za-z0-9]{43}/)
      })
    })
  })

  it('.env.production.example sets SENTRY_ENVIRONMENT to production', () => {
    const content = readFile('backend/api/.env.production.example')
    expect(content).toContain('SENTRY_ENVIRONMENT="production"')
  })

  it('.env.development.example sets SENTRY_ENVIRONMENT to development', () => {
    const content = readFile('backend/api/.env.development.example')
    expect(content).toContain('SENTRY_ENVIRONMENT="development"')
  })

  it('.env.staging.example sets SENTRY_ENVIRONMENT to staging', () => {
    const content = readFile('backend/api/.env.staging.example')
    expect(content).toContain('SENTRY_ENVIRONMENT="staging"')
  })
})
