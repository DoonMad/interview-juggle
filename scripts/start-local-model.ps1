# Start a prepared, loopback-only Qwen server. Pass -Prepare for the optional 2.5 GB model download.
param([switch]$Prepare, [switch]$PrepareOnly, [switch]$PrintCommand)
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '../.local/model-runtime'
$runtime = Join-Path $root 'llama-b13171'
$binary = Join-Path $runtime 'llama-server.exe'
$model = Join-Path $root 'Qwen3-4B-Q4_K_M.gguf'
$zip = Join-Path $root 'llama-b13171-bin-win-vulkan-x64.zip'

function Get-VerifiedFile($path, $url, $hash) {
    if (!(Test-Path -LiteralPath $path)) {
        $partial = "$path.partial"
        curl.exe --fail --silent --show-error --location --retry 2 --output $partial $url
        if ($LASTEXITCODE -ne 0) { throw "Download failed for $path" }
        if ((Get-FileHash -LiteralPath $partial).Hash -ne $hash) { throw "Incomplete or invalid download: $partial" }
        Move-Item -LiteralPath $partial -Destination $path
    } elseif ((Get-FileHash -LiteralPath $path).Hash -ne $hash) {
        throw "Checksum mismatch: $path"
    }
}

if ($Prepare -or $PrepareOnly) {
    New-Item -Path $root -ItemType Directory -Force | Out-Null
    Get-VerifiedFile $zip 'https://github.com/ggml-org/llama.cpp/releases/download/b13171/llama-b13171-bin-win-vulkan-x64.zip' '71436f810fce3195ce5f90603184cc14da31f5401c60d1624ef8c723ff74a0cd'
    if (!(Test-Path -LiteralPath $binary)) { Expand-Archive -LiteralPath $zip -DestinationPath $runtime }
    Get-VerifiedFile $model 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf?download=true' '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5'
}
if (!(Test-Path -LiteralPath $binary) -or !(Test-Path -LiteralPath $model)) {
    throw 'Model files missing. On Windows x64, run this script with -Prepare to download the optional local model.'
}
if ($PrepareOnly) { return }
$modelPort = if ($env:RECRUITER_MODEL_PORT) { [int]$env:RECRUITER_MODEL_PORT } else { 8097 }
$options = @('--model', $model, '--host', '127.0.0.1', '--port', "$modelPort", '--alias', 'qwen3-4b',
    '--ctx-size', '16384', '--parallel', '1', '--gpu-layers', 'all', '--threads', '4',
    '--cache-ram', '0', '--reasoning', 'off', '--jinja', '--cors-origins', "http://127.0.0.1:$modelPort", '--no-cors-credentials')
if ($PrintCommand) { ConvertTo-Json -Compress -InputObject (@($binary) + $options); return }
& $binary @options
exit $LASTEXITCODE
