# Hamama — Monitoring & Error Tracking Setup Guide

This document covers the external configuration required for Sentry, PostHog, and UptimeRobot.
All monitoring SDKs are already integrated into the codebase — this guide covers the dashboard/console setup only.

---

## 1. Sentry — Error Tracking

### Create Sentry Projects

1. Go to [sentry.io](https://sentry.io) → New Project
2. Create **3 projects** (one per app type):
   - `hamama-backend` → Platform: **Node.js / NestJS**
   - `hamama-customer` → Platform: **React Native**
   - `hamama-merchant` → Platform: **React Native**
   - `hamama-driver` → Platform: **React Native**
3. Copy the **DSN** for each project

### Configure Environment Variables

**Backend (`backend/api/.env.production`):**
```env
SENTRY_DSN=https://your-dsn@sentry.io/project-id
SENTRY_ENVIRONMENT=production
```

**Mobile apps (EAS Secrets or `.env`):**
```env
EXPO_PUBLIC_SENTRY_DSN=https://your-mobile-dsn@sentry.io/project-id
```

### Configure Alerts

In Sentry dashboard for each project:
- **Alert Rule:** "Send a notification when a new issue is created"
- **Notification Channel:** Email + Slack webhook
- Slack webhook URL: Set in Sentry → Project Settings → Integrations → Slack

---

## 2. PostHog — Product Analytics

### Create PostHog Project

1. Go to [eu.posthog.com](https://eu.posthog.com) → New Project
2. Project name: `Hamama`
3. Region: **EU** (required for GDPR / Egypt Data Protection Law 151/2020)
4. Copy the **Project API Key**

### Configure Environment Variables

**Mobile apps (EAS Secrets or `.env`):**
```env
EXPO_PUBLIC_POSTHOG_API_KEY=phc_your_project_api_key
```

### Session Replay Setup

Session Replay is enabled **only for the Customer app** (configured in code).
In PostHog dashboard:
- Go to **Recordings** → Enable "Record User Sessions"
- Set sampling rate: **100%** for development, **10%** for production (cost control)

### Key Events to Track

Events are defined in `packages/config/posthog.ts`:
| Event | Trigger |
|---|---|
| `order_placed` | After checkout confirmation |
| `merchant_accepted` | After merchant taps Accept |
| `driver_cashout_requested` | After driver taps Cashout |
| `user_registered` | After OTP verification |

---

## 3. UptimeRobot — Backend Uptime Monitoring

### Create UptimeRobot Monitor

1. Go to [uptimerobot.com](https://uptimerobot.com) → Add New Monitor
2. **Monitor Type:** HTTP(s)
3. **Friendly Name:** `Hamama API Health`
4. **URL:** `https://api.hamama.app/api/v1/health`
5. **Monitoring Interval:** 5 minutes
6. **Monitor Timeout:** 30 seconds
7. **Keyword Monitoring:** Optional — look for `"status":"ok"`

### Configure Alert Contacts

1. Go to **Alert Contacts** → Add Alert Contact
2. Add **Email** contact: ops team email
3. Add **SMS** contact: ops team phone number (Egyptian number, +20...)
4. Alert when: **Down** — immediately (0 minutes threshold)
5. Alert when: **Back Up** — immediately

### Maintenance Windows

Configure in UptimeRobot → **Maintenance Windows:**
- Name: `Scheduled Maintenance`
- Day: Flexible (never between 6AM–11PM EET per NFR-03.5)
- Duration: As needed

---

## 4. GitHub Actions Secrets Required

Add these secrets to **GitHub → Repository Settings → Secrets and Variables → Actions:**

| Secret Name | Description |
|---|---|
| `SENTRY_DSN` | Backend Sentry DSN |
| `SENTRY_ENVIRONMENT` | Environment name (production) |
| `SENTRY_AUTH_TOKEN` | Sentry auth token for source maps upload |
| `EXPO_PUBLIC_SENTRY_DSN` | Mobile Sentry DSN |
| `EXPO_PUBLIC_POSTHOG_API_KEY` | PostHog project API key |

---

## 5. Verification Checklist

After configuration, verify:
- [ ] `GET /api/v1/health` returns HTTP 200 in production
- [ ] Trigger a test error in Sentry (use Sentry test button in dashboard)
- [ ] UptimeRobot shows "UP" status for hamama API health monitor
- [ ] PostHog receives test event after first app launch
- [ ] Session Replay captures a customer app session
- [ ] Sentry email/Slack alerts fire on a test issue
