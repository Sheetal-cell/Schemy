param(
    [Parameter(Mandatory = $true)]
    [string]$DumpPath,
    [string]$Container = "schemeguide-db",
    [string]$Database = "schemeguide",
    [string]$User = "schemeguide"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$resolvedDump = (Resolve-Path $DumpPath).Path
$manifestPath = Join-Path (Split-Path $resolvedDump) "manifest.json"
if (-not (Test-Path $manifestPath)) { throw "manifest.json is required alongside the database dump" }
$manifest = Get-Content $manifestPath -Raw | ConvertFrom-Json
$config = Get-Content (Join-Path $root "configs/models.json") -Raw | ConvertFrom-Json
if ($manifest.schema_version -ne 1) { throw "Unsupported index manifest schema." }
if ($manifest.fake_models -ne $false) { throw "Refusing to import a fake-model index." }
if ($manifest.dump_file -ne (Split-Path $resolvedDump -Leaf)) {
    throw "Dump filename does not match the snapshot manifest."
}
if ($manifest.embedding_model -ne $config.embedding.model_id -or
    $manifest.embedding_revision -ne $config.embedding.revision -or
    [int]$manifest.embedding_dimension -ne [int]$config.embedding.dimension -or
    $manifest.reranker_model -ne $config.reranker.model_id -or
    $manifest.reranker_revision -ne $config.reranker.revision) {
    throw "Snapshot model versions do not match this checkout's configs/models.json."
}
$actualHash = (Get-FileHash $resolvedDump -Algorithm SHA256).Hash.ToLower()
if ($actualHash -ne $manifest.dump_sha256) { throw "Database dump SHA256 does not match manifest" }
if ([int64]$manifest.index_row_count -lt 1) { throw "Manifest reports an empty index." }
Write-Host "Verified snapshot checksum and pinned model metadata."
Write-Host "Source Git SHA: $($manifest.git_sha)"
Write-Host "Chunks: $($manifest.index_row_count)"
$containerDump = "/tmp/schemeguide-import.dump"
docker cp $resolvedDump "${Container}:$containerDump"
if ($LASTEXITCODE -ne 0) { throw "Could not copy database dump" }
Write-Warning "Restore replaces matching database objects in $Database. Back up local data first."
$restoreArgs = @("-U", $User, "-d", $Database, "--clean", "--if-exists",
    "--no-owner", "--no-privileges", "--single-transaction", "--exit-on-error", $containerDump)
docker exec $Container pg_restore @restoreArgs
$restoreExitCode = $LASTEXITCODE
docker exec $Container rm -f $containerDump | Out-Null
if ($restoreExitCode -ne 0) { throw "Database restore failed. Inspect the PostgreSQL logs." }
$summary = docker exec $Container psql -U $User -d $Database -At -F "|" -c @"
SELECT COUNT(*), COUNT(DISTINCT embedding_model), MIN(embedding_model),
       COUNT(DISTINCT embedding_revision), MIN(embedding_revision),
       COUNT(*) FILTER (WHERE embedding_fake_models)
FROM schemeguide_chunks;
"@
if ($LASTEXITCODE -ne 0) { throw "Restore completed but index verification query failed." }
$fields = "$summary".Trim() -split "\|"
if ($fields.Count -ne 6 -or
    [int64]$fields[0] -ne [int64]$manifest.index_row_count -or
    [int]$fields[1] -ne 1 -or
    $fields[2] -ne $config.embedding.model_id -or
    [int]$fields[3] -ne 1 -or
    $fields[4] -ne $config.embedding.revision -or
    [int64]$fields[5] -ne 0) {
    throw "Restored database index metadata/count does not match the manifest."
}
Write-Host "Database import and post-restore verification completed: $($fields[0]) chunks."
