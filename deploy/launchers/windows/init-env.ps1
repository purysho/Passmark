# Creates deploy\.env from deploy\env.example with fresh random secrets.
# Run by Start-Passmark.cmd when deploy\.env does not exist yet. Never overwrites an existing .env.
$ErrorActionPreference = "Stop"
$deploy = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$example = Join-Path $deploy "env.example"
$target = Join-Path $deploy ".env"
if (Test-Path $target) { exit 0 }
if (-not (Test-Path $example)) { Write-Error "deploy\env.example not found"; exit 1 }

function New-Hex([int]$bytes) {
  $buf = New-Object byte[] $bytes
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buf)
  ($buf | ForEach-Object { $_.ToString("x2") }) -join ""
}

$text = Get-Content -Raw -Encoding UTF8 $example
$text = $text -replace "(?m)^DB_PASSWORD=[^\r\n]*", ("DB_PASSWORD=" + (New-Hex 24))
$text = $text -replace "(?m)^N8N_ENCRYPTION_KEY=[^\r\n]*", ("N8N_ENCRYPTION_KEY=" + (New-Hex 32))
$text = $text -replace "(?m)^PASSMARK_R13_WEBHOOK_SIGNATURE=[^\r\n]*", ("PASSMARK_R13_WEBHOOK_SIGNATURE=" + (New-Hex 32))
[System.IO.File]::WriteAllText($target, $text, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "Created deploy\.env with fresh random secrets (keep it private; never commit it)."
