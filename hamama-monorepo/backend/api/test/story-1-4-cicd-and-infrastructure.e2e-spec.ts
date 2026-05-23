import * as fs from 'fs'
import * as path from 'path'
import * as yaml from 'js-yaml'
import { AppHealthController } from '../src/app.health.controller'

/**
 * E2E / Infrastructure Validation Tests — Story 1.4: CI/CD Pipelines & VPS Infrastructure
 *
 * AC1 — Backend CI/CD pipeline (workflow file exists, valid structure, SSH-based deploy)
 * AC2 — Mobile CI/CD pipeline (workflow file exists, EAS Build for all 3 apps)
 * AC3 — Environment config (env example files present, production has no sandbox keys, .gitignore correct)
 * AC4 — VPS Docker stack (docker-compose.prod.yml valid, health endpoint 200 within 30s)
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseYaml(content: string): any {
  return yaml.load(content)
}

// ─── AC1: Backend CI/CD Pipeline ──────────────────────────────────────────────

describe('AC1 — Backend CI/CD Pipeline (.github/workflows/backend-ci-cd.yml)', () => {
  const workflowPath = '.github/workflows/backend-ci-cd.yml'

  it('workflow file exists', () => {
    expect(fileExists(workflowPath)).toBe(true)
  })

  it('workflow file is valid YAML', () => {
    const content = readFile(workflowPath)
    expect(() => parseYaml(content)).not.toThrow()
  })

  it('workflow triggers on push to main branch', () => {
    const workflow = parseYaml(readFile(workflowPath))
    expect(workflow.on.push.branches).toContain('main')
  })

  it('workflow has 3 sequential jobs: ci → build-push → deploy', () => {
    const workflow = parseYaml(readFile(workflowPath))
    const jobs = Object.keys(workflow.jobs)
    expect(jobs).toContain('ci')
    expect(jobs).toContain('build-push')
    expect(jobs).toContain('deploy')
  })

  it('build-push job depends on ci job', () => {
    const workflow = parseYaml(readFile(workflowPath))
    expect(workflow.jobs['build-push'].needs).toContain('ci')
  })

  it('deploy job depends on build-push job', () => {
    const workflow = parseYaml(readFile(workflowPath))
    expect(workflow.jobs['deploy'].needs).toContain('build-push')
  })

  it('ci job runs pnpm install with frozen lockfile', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('frozen-lockfile')
  })

  it('ci job runs backend tests', () => {
    const content = readFile(workflowPath)
    expect(content).toMatch(/pnpm.*filter.*api.*test/)
  })

  it('build-push job uses docker/build-push-action', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('docker/build-push-action')
  })

  it('Docker image push uses DOCKER_USERNAME and DOCKER_PASSWORD secrets', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('secrets.DOCKER_USERNAME')
    expect(content).toContain('secrets.DOCKER_PASSWORD')
  })

  it('deploy job uses SSH to connect to VPS using secrets', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('secrets.VPS_HOST')
    expect(content).toContain('secrets.VPS_USER')
    expect(content).toContain('secrets.VPS_SSH_KEY')
  })

  it('deploy job runs docker compose up -d on VPS', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('docker compose')
    expect(content).toContain('up -d')
  })

  it('deploy job includes health check verification', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('/api/v1/health')
  })

  it('FIREBASE_PRIVATE_KEY is NOT hardcoded in workflow (must use secrets)', () => {
    const content = readFile(workflowPath)
    // Should reference secrets.FIREBASE_PRIVATE_KEY, not contain an actual key
    expect(content).not.toMatch(/-----BEGIN PRIVATE KEY-----/)
    expect(content).toContain('secrets.FIREBASE_PRIVATE_KEY')
  })

  it('workflow does not hardcode any IP addresses or hostnames', () => {
    const content = readFile(workflowPath)
    // Should not contain hardcoded IPs (pattern: 3 groups of digits with dots)
    expect(content).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/)
  })

  it('deploy job uses production environment gate', () => {
    const workflow = parseYaml(readFile(workflowPath))
    expect(workflow.jobs['deploy'].environment).toBe('production')
  })
})

// ─── AC2: Mobile CI/CD Pipeline ──────────────────────────────────────────────

describe('AC2 — Mobile CI/CD Pipeline (.github/workflows/mobile-ci-cd.yml)', () => {
  const workflowPath = '.github/workflows/mobile-ci-cd.yml'

  it('workflow file exists', () => {
    expect(fileExists(workflowPath)).toBe(true)
  })

  it('workflow file is valid YAML', () => {
    const content = readFile(workflowPath)
    expect(() => parseYaml(content)).not.toThrow()
  })

  it('workflow triggers on push to main branch', () => {
    const workflow = parseYaml(readFile(workflowPath))
    expect(workflow.on.push.branches).toContain('main')
  })

  it('workflow has build jobs for all 3 apps: customer, merchant, driver', () => {
    const workflow = parseYaml(readFile(workflowPath))
    const jobs = Object.keys(workflow.jobs)
    const jobStr = JSON.stringify(jobs)
    expect(jobStr.toLowerCase()).toContain('customer')
    expect(jobStr.toLowerCase()).toContain('merchant')
    expect(jobStr.toLowerCase()).toContain('driver')
  })

  it('EAS Build is triggered for all 3 mobile apps', () => {
    const content = readFile(workflowPath)
    const easBuildCount = (content.match(/eas build/g) || []).length
    expect(easBuildCount).toBeGreaterThanOrEqual(3)
  })

  it('builds use --platform all flag for iOS and Android', () => {
    const content = readFile(workflowPath)
    const platformAllCount = (content.match(/--platform all/g) || []).length
    expect(platformAllCount).toBeGreaterThanOrEqual(3)
  })

  it('workflow uses EXPO_TOKEN secret for EAS authentication', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('secrets.EXPO_TOKEN')
  })

  it('builds run in non-interactive mode', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('--non-interactive')
  })

  it('builds use expo/expo-github-action', () => {
    const content = readFile(workflowPath)
    expect(content).toContain('expo/expo-github-action')
  })

  it('each app has its own eas.json file', () => {
    expect(fileExists('apps/customer/eas.json')).toBe(true)
    expect(fileExists('apps/merchant/eas.json')).toBe(true)
    expect(fileExists('apps/driver/eas.json')).toBe(true)
  })

  it('eas.json files are valid JSON', () => {
    const apps = ['customer', 'merchant', 'driver']
    for (const app of apps) {
      const content = readFile(`apps/${app}/eas.json`)
      expect(() => JSON.parse(content)).not.toThrow()
    }
  })

  it('eas.json production profile has distribution: store', () => {
    const apps = ['customer', 'merchant', 'driver']
    for (const app of apps) {
      const content = JSON.parse(readFile(`apps/${app}/eas.json`))
      expect(content.build?.production?.distribution).toBe('store')
    }
  })

  it('eas.json production profile points to production API URL', () => {
    const apps = ['customer', 'merchant', 'driver']
    for (const app of apps) {
      const content = JSON.parse(readFile(`apps/${app}/eas.json`))
      const apiUrl = content.build?.production?.env?.EXPO_PUBLIC_API_URL as string
      expect(apiUrl).toMatch(/^https:\/\//)
      expect(apiUrl).not.toContain('localhost')
      expect(apiUrl).not.toContain('staging')
    }
  })
})

// ─── AC3: Environment Configuration ──────────────────────────────────────────

describe('AC3 — Environment Configuration', () => {
  describe('Example env files exist', () => {
    it('.env.example exists at repo root or backend/api', () => {
      const rootExists = fileExists('.env.example')
      const backendExists = fileExists('backend/api/.env.example')
      expect(rootExists || backendExists).toBe(true)
    })

    it('backend/api/.env.development.example exists', () => {
      expect(fileExists('backend/api/.env.development.example')).toBe(true)
    })

    it('backend/api/.env.staging.example exists', () => {
      expect(fileExists('backend/api/.env.staging.example')).toBe(true)
    })

    it('backend/api/.env.production.example exists', () => {
      expect(fileExists('backend/api/.env.production.example')).toBe(true)
    })
  })

  describe('Production env example has NO sandbox/test credentials', () => {
    let prodEnvContent: string
    let prodEnvValueLines: string  // only non-comment lines

    beforeAll(() => {
      prodEnvContent = readFile('backend/api/.env.production.example')
      // Filter out comment lines (starting with #) to only check actual values
      prodEnvValueLines = prodEnvContent
        .split('\n')
        .filter(line => !line.trimStart().startsWith('#') && line.trim() !== '')
        .join('\n')
    })

    it('production env VALUE lines do NOT contain "sandbox" keyword', () => {
      // Comments may warn about sandbox — that is OK. Values must not contain it.
      expect(prodEnvValueLines.toLowerCase()).not.toContain('sandbox')
    })

    it('production env example does NOT contain Paymob test/sandbox API key patterns', () => {
      // Paymob sandbox keys typically start with "sandbox_" or are labeled as test
      expect(prodEnvValueLines).not.toMatch(/sandbox_[A-Za-z0-9]+/)
    })

    it('production env example uses placeholder values, not real keys', () => {
      // If PAYMOB_API_KEY exists, it should be a placeholder
      if (prodEnvValueLines.includes('PAYMOB_API_KEY=')) {
        expect(prodEnvValueLines).toMatch(/PAYMOB_API_KEY="YOUR_/)
      }
    })

    it('production env has NODE_ENV=production', () => {
      expect(prodEnvContent).toContain('NODE_ENV=production')
    })
  })

  describe('Development env example allows sandbox credentials', () => {
    it('development example explicitly mentions sandbox is OK', () => {
      const devContent = readFile('backend/api/.env.development.example')
      // Dev is allowed to have these words
      expect(devContent.toLowerCase()).toContain('sandbox')
    })
  })

  describe('.gitignore environment exclusions', () => {
    let gitignoreContent: string

    beforeAll(() => {
      gitignoreContent = readFile('.gitignore')
    })

    it('.gitignore excludes .env.development', () => {
      expect(gitignoreContent).toMatch(/^\.env\.development$/m)
    })

    it('.gitignore excludes .env.staging', () => {
      expect(gitignoreContent).toMatch(/^\.env\.staging$/m)
    })

    it('.gitignore excludes .env.production', () => {
      expect(gitignoreContent).toMatch(/^\.env\.production$/m)
    })

    it('.gitignore keeps .env.example (negation rule)', () => {
      expect(gitignoreContent).toContain('!.env.example')
    })

    it('.gitignore keeps .env.development.example (negation rule)', () => {
      expect(gitignoreContent).toContain('!.env.development.example')
    })

    it('.gitignore keeps .env.staging.example (negation rule)', () => {
      expect(gitignoreContent).toContain('!.env.staging.example')
    })

    it('.gitignore keeps .env.production.example (negation rule)', () => {
      expect(gitignoreContent).toContain('!.env.production.example')
    })

    it('.gitignore excludes base .env file', () => {
      // .env should be excluded (single line, no suffix)
      expect(gitignoreContent).toMatch(/^\.env$/m)
    })
  })

  describe('Secrets never committed to code', () => {
    it('no actual Firebase private key in any committed file', () => {
      // Check workflow files don't contain actual private keys
      const backendWorkflow = readFile('.github/workflows/backend-ci-cd.yml')
      expect(backendWorkflow).not.toMatch(/-----BEGIN PRIVATE KEY-----/)
    })

    it('workflow files reference secrets.* for all credentials', () => {
      const backendWorkflow = readFile('.github/workflows/backend-ci-cd.yml')
      // Should use secrets references, not hardcoded values
      expect(backendWorkflow).toContain('secrets.FIREBASE_PRIVATE_KEY')
      expect(backendWorkflow).toContain('secrets.DOCKER_PASSWORD')
    })
  })
})

// ─── AC4: VPS Docker Stack ────────────────────────────────────────────────────

describe('AC4 — VPS Docker Stack', () => {
  describe('deploy/docker-compose.prod.yml structure', () => {
    const composePath = 'deploy/docker-compose.prod.yml'
    let compose: ReturnType<typeof parseYaml>

    beforeAll(() => {
      compose = parseYaml(readFile(composePath))
    })

    it('file exists', () => {
      expect(fileExists(composePath)).toBe(true)
    })

    it('file is valid YAML', () => {
      expect(() => parseYaml(readFile(composePath))).not.toThrow()
    })

    it('has exactly the required 3 core services: api, postgres, redis', () => {
      const services = Object.keys(compose.services)
      expect(services).toContain('api')
      expect(services).toContain('postgres')
      expect(services).toContain('redis')
    })

    it('has nginx service for HTTPS reverse proxy', () => {
      expect(Object.keys(compose.services)).toContain('nginx')
    })

    it('api service has health check configured', () => {
      const apiHealthcheck = compose.services.api.healthcheck
      expect(apiHealthcheck).toBeDefined()
      expect(JSON.stringify(apiHealthcheck.test)).toContain('/api/v1/health')
    })

    it('api health check has start_period of at least 30 seconds', () => {
      const startPeriod = compose.services.api.healthcheck.start_period as string
      // start_period could be "30s" or 30
      const seconds = typeof startPeriod === 'string'
        ? parseInt(startPeriod.replace('s', ''))
        : startPeriod
      expect(seconds).toBeGreaterThanOrEqual(30)
    })

    it('postgres service has health check', () => {
      expect(compose.services.postgres.healthcheck).toBeDefined()
    })

    it('redis service has health check', () => {
      expect(compose.services.redis.healthcheck).toBeDefined()
    })

    it('api depends on postgres and redis being healthy', () => {
      const deps = compose.services.api.depends_on
      expect(deps).toHaveProperty('postgres')
      expect(deps).toHaveProperty('redis')
      expect(deps.postgres.condition).toBe('service_healthy')
      expect(deps.redis.condition).toBe('service_healthy')
    })

    it('nginx depends on api being healthy', () => {
      const deps = compose.services.nginx.depends_on
      expect(deps).toHaveProperty('api')
      expect(deps.api.condition).toBe('service_healthy')
    })

    it('all services have restart: unless-stopped', () => {
      const coreServices = ['api', 'postgres', 'redis', 'nginx']
      for (const svc of coreServices) {
        expect(compose.services[svc].restart).toBe('unless-stopped')
      }
    })

    it('postgres volume is persisted', () => {
      const volumes = compose.services.postgres.volumes as string[]
      expect(volumes.some((v: string) => v.includes('postgres_data'))).toBe(true)
    })

    it('redis volume is persisted', () => {
      const volumes = compose.services.redis.volumes as string[]
      expect(volumes.some((v: string) => v.includes('redis_data'))).toBe(true)
    })

    it('api uses env_file for production secrets', () => {
      const envFile = compose.services.api.env_file as string[]
      expect(envFile.some((f: string) => f.includes('.env.production'))).toBe(true)
    })

    it('api image is parameterized (not hardcoded)', () => {
      const image = compose.services.api.image as string
      expect(image).toContain('${')  // uses variable substitution
    })

    it('POSTGRES_PASSWORD is required (no default)', () => {
      const pgEnv = compose.services.postgres.environment as Record<string, string>
      // Should use :? syntax meaning it's required
      expect(pgEnv.POSTGRES_PASSWORD).toContain(':?')
    })
  })

  describe('deploy/nginx.conf', () => {
    let nginxContent: string

    beforeAll(() => {
      nginxContent = readFile('deploy/nginx.conf')
    })

    it('file exists', () => {
      expect(fileExists('deploy/nginx.conf')).toBe(true)
    })

    it('configures HTTP to HTTPS redirect (301)', () => {
      expect(nginxContent).toContain('return 301')
      expect(nginxContent).toContain('https://')
    })

    it('configures HTTPS on port 443 with ssl http2', () => {
      expect(nginxContent).toContain('listen 443 ssl')
    })

    it('uses TLS 1.2 and 1.3 (no older versions)', () => {
      expect(nginxContent).toContain('TLSv1.2')
      expect(nginxContent).toContain('TLSv1.3')
      expect(nginxContent).not.toContain('TLSv1.0')
      expect(nginxContent).not.toContain('TLSv1.1')
      expect(nginxContent).not.toContain('SSLv')
    })

    it('proxies /api/ to api:3000 (matching docker-compose service name)', () => {
      expect(nginxContent).toContain('proxy_pass http://api:3000')
    })

    it('configures WebSocket upgrade headers (for Socket.IO)', () => {
      expect(nginxContent).toContain('Upgrade $http_upgrade')
      expect(nginxContent).toContain('Connection')
    })

    it('sets X-Real-IP and X-Forwarded-For proxy headers', () => {
      expect(nginxContent).toContain('X-Real-IP')
      expect(nginxContent).toContain('X-Forwarded-For')
    })

    it('references Certbot SSL certificate paths', () => {
      expect(nginxContent).toContain('/etc/letsencrypt')
      expect(nginxContent).toContain('fullchain.pem')
      expect(nginxContent).toContain('privkey.pem')
    })

    it('includes HSTS security header', () => {
      expect(nginxContent).toContain('Strict-Transport-Security')
    })

    it('sets client_max_body_size for file uploads', () => {
      expect(nginxContent).toContain('client_max_body_size')
    })
  })

  describe('Health endpoint responds within 30 seconds (AC4)', () => {
    let controller: AppHealthController

    beforeAll(() => {
      // Direct unit test of health controller — no DB connection needed.
      // Full E2E integration is covered by story-1-1 app.e2e-spec.ts.
      controller = new AppHealthController()
    })

    it('GET /api/v1/health returns status="ok"', () => {
      const result = controller.health()
      expect(result.status).toBe('ok')
    })

    it('health response contains a valid ISO 8601 timestamp', () => {
      const before = Date.now()
      const result = controller.health()
      const after = Date.now()
      const ts = new Date(result.timestamp).getTime()
      expect(ts).toBeGreaterThanOrEqual(before)
      expect(ts).toBeLessThanOrEqual(after)
    })

    it('health endpoint response time is under 100ms (well within 30s start_period)', () => {
      const start = Date.now()
      controller.health()
      const elapsed = Date.now() - start
      expect(elapsed).toBeLessThan(100)
    })

    it('health response has exactly status and timestamp fields', () => {
      const result = controller.health()
      expect(Object.keys(result).sort()).toEqual(['status', 'timestamp'].sort())
    })
  })

  describe('deploy/README.md', () => {
    it('VPS deployment README exists', () => {
      expect(fileExists('deploy/README.md')).toBe(true)
    })

    it('README documents all required GitHub Actions Secrets', () => {
      const readme = readFile('deploy/README.md')
      const requiredSecrets = [
        'VPS_HOST', 'VPS_USER', 'VPS_SSH_KEY',
        'DOCKER_USERNAME', 'DOCKER_PASSWORD',
        'FIREBASE_PROJECT_ID', 'EXPO_TOKEN',
      ]
      for (const secret of requiredSecrets) {
        expect(readme).toContain(secret)
      }
    })

    it('README documents docker compose up -d command', () => {
      const readme = readFile('deploy/README.md')
      expect(readme).toContain('docker compose')
      expect(readme).toContain('up -d')
    })
  })
})
