param(
    [Parameter(Mandatory = $true)]
    [string]$DumpPath,

    [string]$Container = "schemeguide-db",
    [string]$Database = "schemeguide",
    [string]$User = "schemeguide"
)

$ErrorActionPreference = "Stop"

$resolvedDump = (Resolve-Path $DumpPath).Path
$manifestPath = Join-Path (Split-Path $resolvedDump) "manifest.json"

if (-not (Test-Path $manifestPath)) {
    throw "manifest.json is required alongside the database dump"
}

$manifest = Get-Content $manifestPath -Raw | ConvertFrom-Json
$actualHash = (Get-FileHash $resolvedDump -Algorithm SHA256).Hash.ToLower()

if ($actualHash -ne $manifest.dump_sha256) {
    throw "Database dump SHA256 does not match manifest"
}

Write-Host "Verified dump checksum."
Write-Host "Source Git SHA: $($manifest.git_sha)"
Write-Host "Embedding model: $($manifest.embedding_model)"
Write-Host "Embedding revision: $($manifest.embedding_revision)"

$containerDump = "/tmp/schemeguide-import.dump"

docker cp $resolvedDump "${Container}:$containerDump"
if ($LASTEXITCODE -ne 0) { throw "Could not copy database dump" }

Write-Warning "Restore into an EMPTY target database. Existing conflicting objects may cause restore errors."

docker exec $Container pg_restore `
    -U $User `
    -d $Database `
    --no-owner `
    --no-privileges `
    --exit-on-error `
    $containerDump

$restoreExitCode = $LASTEXITCODE
docker exec $Container rm -f $containerDump | Out-Null

if ($restoreExitCode -ne 0) {
    throw "Database restore failed. Inspect the PostgreSQL logs."
}

Write-Host "Database import completed."
