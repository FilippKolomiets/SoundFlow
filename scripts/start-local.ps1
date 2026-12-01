[CmdletBinding()]
param(
    [ValidateRange(1,65535)][int]$WebPort = 3000,
    [ValidateRange(1,65535)][int]$ApiPort = 8000,
    [ValidateRange(1,65535)][int]$DatabasePort = 55432,
    [string]$PostgresBin,
    [string]$DataDirectory = '.local'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$sessionKeys = @('SF_DATABASE_URL', 'SF_SECRET', 'SF_ENVIRONMENT', 'SF_ORIGINS',
    'SF_VITE_BACKEND', 'VITE_USE_MOCK_API', 'PGPASSWORD')
$oldEnvironment = @{}
foreach ($key in $sessionKeys) {
    $oldEnvironment[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
}

function Invoke-Checked {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Executable exited with code $LASTEXITCODE" }
}

function New-ProjectSecret {
    $bytes = New-Object byte[] 48
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
}

function Get-OpenPort {
    param([int]$Preferred, [bool]$Fixed)
    $last = if ($Fixed) { $Preferred } else { [Math]::Min(65535, $Preferred + 20) }
    for ($port = $Preferred; $port -le $last; $port++) {
        $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port)
        $listener.ExclusiveAddressUse = $true
        try {
            $listener.Start()
            return $port
        } catch [Net.Sockets.SocketException] {
            if ($Fixed) { throw "Local port $port is already in use." }
        } finally {
            $listener.Stop()
        }
    }
    throw "No free local port in the range $Preferred to $last."
}

Push-Location -LiteralPath $root
$server = $null
$startedDatabase = $false
try {
    $ApiPort = Get-OpenPort $ApiPort ($PSBoundParameters.ContainsKey('ApiPort'))
    $WebPort = Get-OpenPort $WebPort ($PSBoundParameters.ContainsKey('WebPort'))
    if ($ApiPort -eq $WebPort -or $ApiPort -eq $DatabasePort -or $WebPort -eq $DatabasePort) {
        throw 'Use distinct ports for the API, frontend and database.'
    }
    if (-not $PostgresBin) {
        $postgresRoot = Join-Path $env:ProgramFiles 'PostgreSQL'
        $installation = Get-ChildItem $postgresRoot -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match '^\d+$' -and [int]$_.Name -ge 17 } |
            Sort-Object { [int]$_.Name } -Descending | Select-Object -First 1
        if ($installation) { $PostgresBin = Join-Path $installation.FullName 'bin' }
    }
    if (-not $PostgresBin -or -not (Test-Path (Join-Path $PostgresBin 'pg_ctl.exe'))) {
        throw 'Install PostgreSQL 17+ or pass -PostgresBin with its bin directory.'
    }
    $python = (Get-Command python.exe).Source
    $npm = (Get-Command npm.cmd).Source
    Invoke-Checked $python @('-c', 'import sys; sys.exit(sys.version_info < (3, 12))')
    $null = New-Item -ItemType Directory -Force -Path $DataDirectory
    $pgData = Join-Path $DataDirectory 'pgdata'
    $passwordFile = Join-Path $DataDirectory 'postgres-password'
    $secretFile = Join-Path $DataDirectory 'session-secret'
    $pgCtl = Join-Path $PostgresBin 'pg_ctl.exe'
    if (-not (Test-Path $passwordFile)) {
        if (Test-Path (Join-Path $pgData 'PG_VERSION')) {
            throw 'The password file for this existing local database is missing.'
        }
        Set-Content -LiteralPath $passwordFile -Value (New-ProjectSecret) -Encoding Ascii
    }
    if (-not (Test-Path $secretFile)) {
        Set-Content -LiteralPath $secretFile -Value (New-ProjectSecret) -Encoding Ascii
    }
    if (-not (Test-Path (Join-Path $pgData 'PG_VERSION'))) {
        Invoke-Checked (Join-Path $PostgresBin 'initdb.exe') @(
            '-D', $pgData, '-U', 'soundflow', '-A', 'scram-sha-256',
            "--pwfile=$passwordFile", '--encoding=UTF8', '--locale=C'
        )
    }

    & $pgCtl -D $pgData status | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Invoke-Checked $pgCtl @(
            '-D', $pgData, '-l', (Join-Path $DataDirectory 'postgres.log'),
            '-o', "-h 127.0.0.1 -p $DatabasePort", '-w', 'start'
        )
        $startedDatabase = $true
    }

    $env:PGPASSWORD = (Get-Content -LiteralPath $passwordFile -Raw).Trim()
    $connection = @('-h','127.0.0.1','-p',"$DatabasePort",'-U','soundflow')
    $lookup = "SELECT 1 FROM pg_database WHERE datname = 'soundflow'"
    $exists = & (Join-Path $PostgresBin 'psql.exe') @connection -X -d postgres -Atc $lookup
    if ($LASTEXITCODE -ne 0) { throw 'Could not connect to the local SoundFlow database.' }
    if ($exists -ne '1') {
        Invoke-Checked (Join-Path $PostgresBin 'createdb.exe') ($connection + @('soundflow'))
    }
    $env:SF_DATABASE_URL = "postgresql+asyncpg://soundflow:${env:PGPASSWORD}@127.0.0.1:${DatabasePort}/soundflow"
    $env:PGPASSWORD = $oldEnvironment['PGPASSWORD']
    $env:SF_SECRET = (Get-Content -LiteralPath $secretFile -Raw).Trim()
    $env:SF_ENVIRONMENT = 'development'
    $env:SF_ORIGINS = ConvertTo-Json -Compress @("http://localhost:$WebPort","http://127.0.0.1:$WebPort")
    $env:SF_VITE_BACKEND = "http://127.0.0.1:$ApiPort"
    $env:VITE_USE_MOCK_API = 'false'

    $absoluteData = (Resolve-Path -LiteralPath $DataDirectory).Path
    $venv = Join-Path $absoluteData 'venv'
    $runtime = Join-Path $venv 'Scripts/python.exe'
    if (-not (Test-Path $runtime)) {
        Invoke-Checked $python @('-m', 'venv', $venv)
    }
    Push-Location backend
    try {
        $stamp = Join-Path $absoluteData 'python-dependencies'
        $dependencies = (Get-FileHash pyproject.toml).Hash + (Get-FileHash requirements.lock).Hash
        if (-not (Test-Path $stamp) -or (Get-Content -LiteralPath $stamp) -ne $dependencies) {
            Invoke-Checked $runtime @('-m', 'pip', 'install', '-c', 'requirements.lock', '.')
            Set-Content -LiteralPath $stamp -Value $dependencies -Encoding Ascii
        }
        Invoke-Checked $runtime @('-m', 'alembic', 'upgrade', 'head')
        $processOptions = @{
            FilePath = $runtime
            WorkingDirectory = (Get-Location).Path
            ArgumentList = @('-m','uvicorn','app.main:app','--host','127.0.0.1','--port',"$ApiPort",'--no-access-log')
            RedirectStandardOutput = Join-Path $absoluteData 'backend.stdout.log'
            RedirectStandardError = Join-Path $absoluteData 'backend.stderr.log'
            WindowStyle = 'Hidden'
            PassThru = $true
        }
        $server = Start-Process @processOptions
    } finally { Pop-Location }

    $ready = $false
    for ($i = 0; $i -lt 30 -and -not $server.HasExited; $i++) {
        try {
            $response = Invoke-RestMethod "http://127.0.0.1:$ApiPort/ready" -TimeoutSec 1
            if ($response.status -eq 'ready') { $ready = $true; break }
        } catch { Start-Sleep -Milliseconds 500 }
    }
    if (-not $ready) { throw "Backend startup failed. See $absoluteData/backend.stderr.log" }

    Push-Location frontend
    try {
        if (-not (Test-Path 'node_modules/.package-lock.json') -or
            (Get-Item 'package-lock.json').LastWriteTimeUtc -gt
                (Get-Item 'node_modules/.package-lock.json').LastWriteTimeUtc) {
            Invoke-Checked $npm @('ci')
        }
        Write-Host "SoundFlow: http://localhost:$WebPort (Ctrl+C to stop)"
        Invoke-Checked $npm @(
            'run', 'dev', '--', '--host', '127.0.0.1', '--port', "$WebPort", '--strictPort', '--bypass-lock'
        )
    } finally { Pop-Location }
} finally {
    if ($server -and -not $server.HasExited) {
        & taskkill.exe /PID $server.Id /T /F | Out-Null
    }
    if ($startedDatabase) { & $pgCtl -D $pgData -m fast -w stop }
    foreach ($key in $sessionKeys) {
        [Environment]::SetEnvironmentVariable($key, $oldEnvironment[$key], 'Process')
    }
    Pop-Location
}
