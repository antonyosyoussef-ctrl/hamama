$ErrorActionPreference = 'Stop'

$apiDir = Join-Path $PSScriptRoot '..\backend\api'
$source = Join-Path $apiDir 'prisma\schema.prisma'
$target = Join-Path $apiDir 'prisma\schema.local.prisma'

$schema = Get-Content $source -Raw -Encoding UTF8
$schema = $schema.Replace('gpsLocation    Unsupported("geometry(Point, 4326)")?  @map("gps_location")', 'gpsLocation    String?  @map("gps_location") @db.Text')

[System.IO.File]::WriteAllText($target, $schema, [System.Text.UTF8Encoding]::new($false))
Write-Host "Generated $target" -ForegroundColor Green