$ErrorActionPreference = 'Stop'

Set-Location $PSScriptRoot\..

$compose = Get-Command docker-compose -ErrorAction SilentlyContinue
if ($compose) {
	& docker-compose -f backend\api\docker-compose.yml up -d postgres redis
} else {
	& docker compose -f backend\api\docker-compose.yml up -d postgres redis
}

Write-Host 'Waiting for containers to become healthy...' -ForegroundColor Cyan
if ($compose) {
	& docker-compose -f backend\api\docker-compose.yml ps
} else {
	& docker compose -f backend\api\docker-compose.yml ps
}

Write-Host 'Local infra started: PostgreSQL localhost:5432, Redis localhost:6379' -ForegroundColor Green
Write-Host 'Next: run scripts\local-backend-setup.ps1' -ForegroundColor Green