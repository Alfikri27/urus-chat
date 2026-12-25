$ErrorActionPreference = "Stop"
$WorkerDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $WorkerDir

if (-not (Test-Path (Join-Path $WorkerDir "node_modules"))) {
    Write-Host "[Urus Chat Worker] Menginstal dependensi..." -ForegroundColor Yellow
    npm install
}

$env:PORT = if ($env:PORT) { $env:PORT } else { "3894" }
Write-Host "[Urus Chat Worker] Menjalankan backend di http://127.0.0.1:$($env:PORT) ..." -ForegroundColor Green
node server.mjs
