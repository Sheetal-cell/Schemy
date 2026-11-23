param(
    [string]$OutputDirectory = "data/index-export",
    [string]$Container = "schemeguide-db",
    [string]$Database = "schemeguide",
    [string]$User = "schemeguide"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$destination = Join-Path $root $OutputDirectory
New-Item -ItemType Directory -Force $destination | Out-Null
$config = Get-Content (Join-Path $root "configs/models.json") -Raw | ConvertFrom-Json
$summary = docker exec $Container psql -U $User -d $Database -At -F "|" -c @"
SELECT COUNT(*), COUNT(DISTINCT embedding_model), MIN(embedding_model),
       COUNT(DISTINCT embedding_revision), MIN(embedding_revision),
       COUNT(*) FILTER (WHERE embedding_fake_models)
FROM schemeguide_chunks;
"@
if ($LASTEXITCODE -ne 0) { throw "Could not inspect the index. Build it first." }
$fields = "$summary".Trim() -split "\|"
if ($fields.Count -ne 6) { throw "Unexpected index verification output: $summary" }
$rowCount = [int64]$fields[0]
if ($rowCount -lt 1) { throw "The index is empty; refusing to export." }
if ([int]$fields[1] -ne 1) { throw "Index contains mixed embedding models/revisions." }
if ($fields[2] -ne $config.embedding.model_id -or [int]$fields[3] -ne 1 -or
    $fields[4] -ne $config.embedding.revision) {
    throw "Index model metadata does not match configs/models.json."
}
if ([int64]$fields[5] -ne 0) { throw "Index contains FAKE_MODELS vectors; refusing to export." }
$dumpName = "schemeguide.dump"
$containerDump = "/tmp/$dumpName"
$dumpPath = Join-Path $destination $dumpName
Write-Host "Exporting $rowCount verified chunks..."
docker exec $Container pg_dump -U $User -d $Database -Fc -f $containerDump
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed" }
docker cp "\${Container}:$containerDump" $dumpPath
if ($LASTEXITCODE -ne 0) { throw "Could not copy database dump" }
docker exec $Container rm -f $containerDump | Out-Null
$hash = (Get-FileHash $dumpPath -Algorithm SHA256).Hash.ToLower()
$gitSha = git -C $root rev-parse HEAD
if ($LASTEXITCODE -ne 0) { $gitSha = "unknown" }
$manifest = @{
    schema_version = 1
    created_utc = [DateTime]::UtcNow.ToString("o")
    git_sha = "$gitSha".Trim()
    database = $Database
    dump_file = $dumpName
    dump_sha256 = $hash
    index_row_count = $rowCount
    fake_models = $false
    embedding_model = $config.embedding.model_id
    embedding_revision = $config.embedding.revision
    embedding_dimension = $config.embedding.dimension
    reranker_model = $config.reranker.model_id
    reranker_revision = $config.reranker.revision
}
$manifest | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $destination "manifest.json") -Encoding utf8
Write-Host "Database dump: $dumpPath"
Write-Host "SHA256: $hash"
Write-Host "Manifest: $(Join-Path $destination 'manifest.json')"
