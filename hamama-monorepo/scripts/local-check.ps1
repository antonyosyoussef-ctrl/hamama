$ErrorActionPreference = 'Continue'

Write-Host 'Hamama local readiness check' -ForegroundColor Cyan
Write-Host ''

function Test-Command($Name) {
  $cmd = Get-Command $Name -ErrorAction SilentlyContinue
  if ($cmd) {
    Write-Host "[OK] $Name -> $($cmd.Source)" -ForegroundColor Green
    return $true
  }

  Write-Host "[MISSING] $Name" -ForegroundColor Yellow
  return $false
}

$nodeOk = Test-Command node
$pnpmOk = Test-Command pnpm
$dockerOk = Test-Command docker

Write-Host ''
if ($nodeOk) { node --version }
if ($pnpmOk) { pnpm --version }
if ($dockerOk) { docker --version }

Write-Host ''
if (-not $dockerOk) {
  Write-Host 'Docker Desktop is required for local PostgreSQL/PostGIS and Redis.' -ForegroundColor Yellow
  Write-Host 'Open PowerShell as Administrator, then run:' -ForegroundColor Yellow
  Write-Host '  winget install --id Docker.DockerDesktop -e --accept-package-agreements --accept-source-agreements' -ForegroundColor White
  Write-Host 'After install, restart Windows if Docker asks, then run this script again.' -ForegroundColor Yellow
  exit 1
}

Write-Host 'Docker found. Next: run scripts\local-infra.ps1' -ForegroundColor Green