# Hamama VPS Deployment Guide

This folder contains all production deployment artifacts for the Hamama API.

## Prerequisites

- Ubuntu 22.04 LTS VPS (DigitalOcean / Hetzner)
- Docker Engine + Docker Compose v2 installed
- Domain `api.hamama.app` pointing to the VPS IP
- Ports 80 and 443 open in firewall

## First-Time VPS Setup

### 1. Install Docker

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker
```

### 2. Create deployment directory

```bash
sudo mkdir -p /opt/hamama
sudo chown $USER:$USER /opt/hamama
cd /opt/hamama
```

### 3. Copy deploy files (done automatically by CI/CD)

```bash
# CI/CD pipeline copies these files automatically via scp
# Manually for first deploy:
scp deploy/docker-compose.prod.yml deploy/nginx.conf user@your-vps:/opt/hamama/
```

### 4. Obtain SSL Certificate (first time only)

```bash
# Temporarily start Nginx without SSL for ACME challenge
docker run --rm -p 80:80 -v /opt/hamama/certbot-webroot:/var/www/certbot \
  nginx:1.25-alpine

# In another terminal:
docker run --rm \
  -v /opt/hamama/certbot-certs:/etc/letsencrypt \
  -v /opt/hamama/certbot-webroot:/var/www/certbot \
  certbot/certbot certonly --webroot \
  -w /var/www/certbot \
  -d api.hamama.app \
  --email ops@hamama.app \
  --agree-tos \
  --no-eff-email
```

### 5. Configure environment variables

```bash
# Copy the appropriate example and fill in real values
cp /opt/hamama/backend/api/.env.production.example /opt/hamama/.env.production
nano /opt/hamama/.env.production  # fill in all values
```

### 6. Start the stack

```bash
cd /opt/hamama
docker compose -f docker-compose.prod.yml up -d
```

### 7. Verify health

```bash
curl https://api.hamama.app/api/v1/health
# Expected: {"data":{"status":"ok"}}
```

## GitHub Actions Secrets Required

Set these in GitHub → Settings → Secrets and Variables → Actions:

| Secret | Description |
|---|---|
| `VPS_HOST` | VPS IP address or hostname |
| `VPS_USER` | SSH username (e.g., `ubuntu` or `deploy`) |
| `VPS_SSH_KEY` | Private SSH key (RSA or Ed25519) |
| `DOCKER_USERNAME` | Docker Hub username |
| `DOCKER_PASSWORD` | Docker Hub access token |
| `PROD_DATABASE_URL` | Full PostgreSQL connection string |
| `PROD_REDIS_URL` | Redis connection string |
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | Firebase service account email |
| `FIREBASE_PRIVATE_KEY` | Firebase private key (multiline) |
| `EXPO_TOKEN` | Expo access token for EAS Build |

## Maintenance

### View logs

```bash
docker compose -f docker-compose.prod.yml logs api -f --tail=100
```

### Force restart API

```bash
docker compose -f docker-compose.prod.yml restart api
```

### Database backup

```bash
docker compose -f docker-compose.prod.yml exec postgres \
  pg_dump -U hamama hamama_db > backup-$(date +%Y%m%d).sql
```

### SSL certificate renewal (automatic via certbot container)

Certbot renews automatically every 12 hours. Manual renewal:

```bash
docker compose -f docker-compose.prod.yml run --rm certbot renew
docker compose -f docker-compose.prod.yml kill -s HUP nginx
```
