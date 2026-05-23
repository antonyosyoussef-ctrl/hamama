$ErrorActionPreference = 'Stop'

Set-Location $PSScriptRoot\..

$dockerBin = 'C:\Program Files\Docker\Docker\resources\bin'
if (Test-Path $dockerBin) {
  $env:Path = "$dockerBin;$env:Path"
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker CLI was not found. Start Docker Desktop or reinstall Docker Desktop.'
}

$desktop = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
if (Test-Path $desktop) {
  Start-Process $desktop
}

Write-Host 'Waiting for Docker engine...' -ForegroundColor Cyan
$ready = $false
for ($i = 1; $i -le 24; $i++) {
  $previousErrorActionPreference = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  docker info *> $null
  $dockerExitCode = $LASTEXITCODE
  $ErrorActionPreference = $previousErrorActionPreference

  if ($dockerExitCode -eq 0) {
    $ready = $true
    break
  }
  Start-Sleep -Seconds 5
}

if (-not $ready) {
  throw 'Docker engine is not ready. If WSL was just enabled, restart Windows, open Docker Desktop, finish any first-run prompts, then run this script again.'
}

& $PSScriptRoot\local-infra.ps1
& $PSScriptRoot\local-backend-setup.ps1

Start-Process powershell -ArgumentList @(
  '-NoExit',
  '-ExecutionPolicy',
  'Bypass',
  '-File',
  (Join-Path $PSScriptRoot 'local-backend.ps1')
)

Start-Process powershell -ArgumentList @(
  '-NoExit',
  '-ExecutionPolicy',
  'Bypass',
  '-File',
  (Join-Path $PSScriptRoot 'local-customer.ps1')
)

Write-Host 'Backend and Customer app terminals launched.' -ForegroundColor Green
Write-Host 'Backend: http://localhost:3000/api/v1' -ForegroundColor Green
Write-Host 'OTP for local testing: 123456' -ForegroundColor Green