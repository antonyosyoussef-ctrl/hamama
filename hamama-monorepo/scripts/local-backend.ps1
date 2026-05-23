$ErrorActionPreference = 'Stop'

Set-Location $PSScriptRoot\..\backend\api

$env:TS_NODE_TRANSPILE_ONLY = 'true'
$env:TS_NODE_PROJECT = 'tsconfig.local.json'
pnpm exec ts-node --project tsconfig.local.json --transpile-only -r tsconfig-paths/register src\main.ts
if ($LASTEXITCODE -ne 0) {
	exit $LASTEXITCODE
}