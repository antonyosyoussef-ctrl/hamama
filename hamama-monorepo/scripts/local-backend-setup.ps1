$ErrorActionPreference = 'Stop'

Set-Location $PSScriptRoot\..\backend\api

function Invoke-Checked {
	param(
		[Parameter(Mandatory = $true)]
		[scriptblock]$Command
	)

	& $Command
	if ($LASTEXITCODE -ne 0) {
		throw "Command failed with exit code $LASTEXITCODE"
	}
}

& $PSScriptRoot\local-prisma-schema.ps1
Invoke-Checked { pnpm exec prisma generate --schema prisma\schema.local.prisma }
Invoke-Checked { pnpm exec prisma db push --schema prisma\schema.local.prisma --accept-data-loss }
Invoke-Checked { pnpm db:seed }

Write-Host 'Database pushed and seeded.' -ForegroundColor Green
Write-Host 'Next: run scripts\local-backend.ps1' -ForegroundColor Green