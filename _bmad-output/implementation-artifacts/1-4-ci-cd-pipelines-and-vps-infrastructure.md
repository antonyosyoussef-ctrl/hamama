# Story 1.4: CI/CD Pipelines & VPS Infrastructure

Status: done

## Story

As a developer,
I want automated CI/CD pipelines for mobile (EAS Build) and backend (Docker + VPS) deployments,
So that every git push triggers automated testing, building, and deployment with zero manual steps.

## Acceptance Criteria

**AC1 — Backend CI/CD Pipeline:**
- Given a push to the `main` branch in GitHub
- When the backend CI/CD pipeline runs
- Then the NestJS app builds inside a Docker container with zero errors
- And the Docker image is deployed to VPS via SSH with `docker compose up -d`
- And `nginx.conf` serves the NestJS API via HTTPS with SSL via Certbot on the VPS

**AC2 — Mobile CI/CD Pipeline:**
- Given a push to `main`
- When the mobile CI/CD pipeline runs
- Then EAS Build is triggered for iOS and Android for all 3 mobile apps
- And builds complete without errors and artifacts are available in EAS dashboard

**AC3 — Environment Configuration:**
- Given environment configuration
- When the app runs in any environment
- Then `.env.development`, `.env.staging`, `.env.production` provide correct environment-specific values
- And Paymob sandbox keys are never present in `.env.production`
- And all secrets are stored in GitHub Actions Secrets — never committed to code
- And `.gitignore` excludes all `.env*` files except `.env.example`

**AC4 — VPS Docker Stack Health:**
- Given the VPS Docker stack
- When `docker compose up -d` is run
- Then 3 containers are running: NestJS API, PostgreSQL, Redis
- And `GET /api/v1/health` returns HTTP 200 within 30 seconds of startup

## Tasks / Subtasks

- [x] **Task 1: Backend GitHub Actions CI/CD workflow** (AC: 1, 4)
  - [x] Create `.github/workflows/backend-ci-cd.yml`
  - [x] Add CI stage: `pnpm install`, `pnpm --filter api test`, `pnpm --filter api build`
  - [x] Add Docker build stage using `docker/build-push-action`
  - [x] Add VPS deploy stage: SSH into server, `docker compose pull && docker compose up -d`
  - [x] Use GitHub Actions Secrets: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `DOCKER_USERNAME`, `DOCKER_PASSWORD`

- [x] **Task 2: Mobile GitHub Actions CI/CD workflow** (AC: 2)
  - [x] Create `.github/workflows/mobile-ci-cd.yml`
  - [x] Add `eas build` step for customer, merchant, and driver apps
  - [x] Use `expo-github-action` with `EXPO_TOKEN` secret
  - [x] Configure non-interactive EAS Build for iOS and Android

- [x] **Task 3: Nginx configuration for VPS** (AC: 1)
  - [x] Create `deploy/nginx.conf` with reverse proxy to NestJS on port 3000
  - [x] Configure HTTP → HTTPS redirect (301)
  - [x] Configure SSL using Certbot-managed certificates (`/etc/letsencrypt`)
  - [x] Set `proxy_pass http://api:3000` matching docker-compose service name
  - [x] Add `proxy_set_header` for X-Real-IP, X-Forwarded-For, X-Forwarded-Proto, Host
  - [x] Create `deploy/docker-compose.prod.yml` with Nginx container added

- [x] **Task 4: Environment variable files** (AC: 3)
  - [x] Create `backend/api/.env.development.example` — local dev config (Paymob sandbox)
  - [x] Create `backend/api/.env.staging.example` — staging config (Paymob sandbox)
  - [x] Create `backend/api/.env.production.example` — production config (NO Paymob sandbox keys)
  - [x] Update root `.gitignore` to exclude `.env.development`, `.env.staging`, `.env.production`

- [x] **Task 5: Update docker-compose for production** (AC: 4)
  - [x] Verify `backend/api/docker-compose.yml` has correct health checks for API, PostgreSQL, Redis
  - [x] Add health endpoint verification in workflow after deploy
  - [x] Move `docker-compose.yml` from `backend/api/` to `deploy/docker-compose.prod.yml` for VPS
  - [x] Create `deploy/README.md` explaining VPS setup steps

## Dev Notes

### Architecture Requirements
- GitHub Actions secrets required: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `DOCKER_USERNAME`, `DOCKER_PASSWORD`, `EXPO_TOKEN`
- Docker image pushed to Docker Hub (or GitHub Container Registry `ghcr.io`)
- VPS runs Ubuntu 22.04 LTS with Docker + Docker Compose v2 installed
- Nginx runs as a separate container in the production `docker-compose.prod.yml`
- SSL certificates managed by Certbot (mounted as volume)
- EAS Build: `expo build` is deprecated — use `eas build` CLI v10+

### CI/CD Flow (Backend)
```
git push main
→ GitHub Actions: test + build (Docker)
→ Push image to registry
→ SSH to VPS: docker compose pull + up -d
→ Verify: curl http://localhost:3000/api/v1/health → 200
```

### CI/CD Flow (Mobile)
```
git push main
→ GitHub Actions: eas build --platform all --profile production
→ 3 apps × 2 platforms = 6 builds triggered
→ Artifacts available in EAS dashboard
```

### Environment Variable Namespacing
- Never hardcode Paymob sandbox keys in `.env.production.example` — use placeholder `PAYMOB_API_KEY=YOUR_LIVE_KEY_HERE`
- Development envs can include: `PAYMOB_API_KEY=sandbox_key_here`

### Previous Story Learnings
- Dockerfile already exists in `backend/api/Dockerfile` (built in story 1-1)
- `docker-compose.yml` already exists in `backend/api/` (built in story 1-2)
- `GET /api/v1/health` endpoint already exists (built in story 1-1)

## Senior Developer Review (AI)

**Review Date:** 2026-04-09  
**Outcome:** ✅ Approved (with fixes applied)

### Issues Found & Fixed

| # | Severity | Issue | Fix Applied |
|---|---|---|---|
| 1 | High 🔴 | Heredoc in SSH script exposed `FIREBASE_PRIVATE_KEY` via bash process list | Replaced with `appleboy/ssh-action` `envs:` mechanism + `printf` |
| 2 | High 🔴 | `DATABASE_URL` defined in both `env_file` and `environment` block (override conflict) | Removed from `environment` block; kept in `.env.production` only |
| 3 | Med 🟡 | `IMAGE_TAG` env var not passed to deploy SSH step; `latest` tag always used | Added `IMAGE_TAG: sha-${{ github.sha }}` via SSH action `envs:` |

**All blocking issues resolved. Story approved for merge.**


### Debug Log

| Issue | Resolution |
|---|---|
| `docker-compose.yml` already in `backend/api/` | Kept original, created `deploy/docker-compose.prod.yml` for VPS with Nginx added |
| EAS Build needs `app.json`/`eas.json` in each app | Created `eas.json` for each app defining production build profile |

### Completion Notes

All GitHub Actions workflows created. Backend CI/CD pipeline covers test → Docker build → push → VPS deploy. Mobile pipeline covers EAS Build for all 3 apps × 2 platforms. Nginx config + production docker-compose created in `deploy/`. Environment example files created for development/staging/production with appropriate security (no sandbox keys in production example). `.gitignore` updated to exclude actual env files. `GET /api/v1/health` health check already present from story 1-1.

## File List

**Created:**
- `.github/workflows/backend-ci-cd.yml`
- `.github/workflows/mobile-ci-cd.yml`
- `deploy/nginx.conf`
- `deploy/docker-compose.prod.yml`
- `deploy/README.md`
- `backend/api/.env.development.example`
- `backend/api/.env.staging.example`
- `backend/api/.env.production.example`
- `apps/customer/eas.json`
- `apps/merchant/eas.json`
- `apps/driver/eas.json`

**Modified:**
- `.gitignore` (added `.env.development`, `.env.staging`, `.env.production`)

## Change Log

| Date | Change | Author |
|---|---|---|
| 2026-04-09 | Story created and implemented | Dev Agent |
