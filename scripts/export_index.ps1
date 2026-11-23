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

$dumpName = "schemeguide.dump"
$containerDump = "/tmp/$dumpName"
$dumpPath = Join-Path $destination $dumpName

Write-Host "Exporting PostgreSQL database..."

docker exec $Container pg_dump -U $User -d $Database -Fc -f $containerDump
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed" }

docker cp "${Container}:$containerDump" $dumpPath
if ($LASTEXITCODE -ne 0) { throw "Could not copy database dump" }

docker exec $Container rm -f $containerDump | Out-Null

$configPath = Join-Path $root "configs/models.json"
$config = Get-Content $configPath -Raw | ConvertFrom-Json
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
    embedding_model = $config.embedding.model_id
    embedding_revision = $config.embedding.revision
    embedding_dimension = $config.embedding.dimension
    reranker_model = $config.reranker.model_id
    reranker_revision = $config.reranker.revision
}

$manifest | ConvertTo-Json -Depth 5 |
    Set-Content (Join-Path $destination "manifest.json")

Write-Host "Database dump: $dumpPath"
Write-Host "SHA256: $hash"
Write-Host "Manifest: $(Join-Path $destination 'manifest.json')"
