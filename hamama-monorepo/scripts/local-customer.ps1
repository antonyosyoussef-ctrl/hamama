$ErrorActionPreference = 'Stop'

Set-Location $PSScriptRoot\..\apps\customer
$env:EXPO_PUBLIC_API_URL = 'http://localhost:3000/api/v1'
$env:EXPO_PUBLIC_LOCAL_AUTH_MODE = 'mock'
$env:EXPO_NO_DEPENDENCY_VALIDATION = '1'
pnpm dev -- --web --clear