param(
  [int]$Port = 43117
)

$projectRoot = Split-Path -Parent $PSScriptRoot
$env:CONTEXT_STUDIO_PORT = $Port
node --no-warnings (Join-Path $projectRoot "server.mjs") --open
