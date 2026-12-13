param(
  [switch]$NoInstall
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $ScriptDir 'backend'
$FrontendDir = Join-Path $ScriptDir 'frontend'

function Write-Step {
  param([string]$Text)
  Write-Host "[BaseCamp] $Text" -ForegroundColor Cyan
}

function Get-FirstCommand {
  param([string[]]$Names)
  foreach ($name in $Names) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
  }
  return $null
}

function Read-EnvFile {
  param([string]$Path)
  $map = @{}
  if (-not (Test-Path $Path)) { return $map }

  foreach ($line in Get-Content $Path) {
    if (-not $line) { continue }
    $trim = $line.Trim()
    if (-not $trim -or $trim.StartsWith('#')) { continue }
    $eq = $trim.IndexOf('=')
    if ($eq -lt 1) { continue }
    $key = $trim.Substring(0, $eq).Trim()
    $val = $trim.Substring($eq + 1).Trim()
    $map[$key] = $val
  }
  return $map
}

function Get-PythonCommand {
  $localPy = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe'
  if (Test-Path $localPy) {
    return @{ Kind = 'exe'; Exe = $localPy }
  }

  $pythonExe = Get-FirstCommand @('python')
  if ($pythonExe -and -not $pythonExe.Contains('WindowsApps')) {
    return @{ Kind = 'exe'; Exe = $pythonExe }
  }

  $pyLauncher = Get-FirstCommand @('py')
  if ($pyLauncher) {
    return @{ Kind = 'launcher'; Exe = $pyLauncher }
  }

  throw 'Python was not found. Install Python 3.12 and retry.'
}

function Get-NpmCommand {
  $npmCmd = Get-FirstCommand @('npm.cmd')
  if ($npmCmd) { return $npmCmd }

  $candidate = 'C:\Program Files\nodejs\npm.cmd'
  if (Test-Path $candidate) { return $candidate }

  throw 'npm.cmd was not found. Install Node.js LTS and retry.'
}

function Get-OllamaCommand {
  $ollama = Get-FirstCommand @('ollama')
  if ($ollama) { return $ollama }

  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'),
    'C:\Program Files\Ollama\ollama.exe'
  )

  foreach ($path in $candidates) {
    if (Test-Path $path) { return $path }
  }

  return $null
}

function Ensure-OllamaReady {
  param(
    [string]$OllamaExe,
    [string]$ModelName
  )

  if (-not $OllamaExe) {
    Write-Host '[BaseCamp] Ollama not found. Skipping local model setup.' -ForegroundColor Yellow
    return
  }

  $healthy = $false
  try {
    $null = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -Method Get -TimeoutSec 2
    $healthy = $true
  } catch {
    $healthy = $false
  }

  if (-not $healthy) {
    Write-Step 'Starting Ollama service...'
    Start-Process -FilePath $OllamaExe -ArgumentList 'serve' -WindowStyle Minimized | Out-Null
    Start-Sleep -Seconds 2
  }

  if (-not $ModelName) { return }

  $hasModel = $false
  try {
    $listOutput = & $OllamaExe list 2>$null
    if ($listOutput -match [regex]::Escape($ModelName)) {
      $hasModel = $true
    }
  } catch {
    $hasModel = $false
  }

  if (-not $hasModel) {
    Write-Step "Pulling local model $ModelName (one-time setup)..."
    & $OllamaExe pull $ModelName
  }
}

function Stop-ExistingServers {
  Write-Step 'Stopping existing dashboard dev servers (if running)...'

  try {
    $targets = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
      Where-Object {
        ($_.CommandLine -match 'uvicorn\s+main:app') -or
        ($_.CommandLine -match 'vite(\s|$).*--port\s+5174')
      }

    foreach ($proc in $targets) {
      Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
    }
  } catch {
    # no-op
  }
}

$py = Get-PythonCommand
$npm = Get-NpmCommand
$envMap = Read-EnvFile (Join-Path $BackendDir '.env')
$aiProvider = ($envMap['AI_PROVIDER'] | ForEach-Object { $_.ToLower() })
$aiModel = $envMap['AI_MODEL']

if ($aiProvider -eq 'ollama') {
  $ollamaExe = Get-OllamaCommand
  Ensure-OllamaReady -OllamaExe $ollamaExe -ModelName $aiModel
}

Stop-ExistingServers

$noInstallVal = if ($NoInstall) { '$true' } else { '$false' }

if ($py.Kind -eq 'launcher') {
  $backendCmd = "Set-Location '$BackendDir'; if (-not $noInstallVal) { & '$($py.Exe)' -3.12 -m pip install -r requirements.txt }; & '$($py.Exe)' -3.12 -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
} else {
  $backendCmd = "Set-Location '$BackendDir'; if (-not $noInstallVal) { & '$($py.Exe)' -m pip install -r requirements.txt }; & '$($py.Exe)' -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"
}

$frontendCmd = "Set-Location '$FrontendDir'; if (-not $noInstallVal) { & '$npm' install }; & '$npm' run dev -- --host 0.0.0.0 --port 5174"

Write-Step 'Starting backend in new terminal...'
Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoExit','-ExecutionPolicy','Bypass','-Command', $backendCmd) | Out-Null

Write-Step 'Starting frontend in new terminal...'
Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoExit','-ExecutionPolicy','Bypass','-Command', $frontendCmd) | Out-Null

Write-Host ''
Write-Host 'Base Camp is booting up.' -ForegroundColor Green
Write-Host 'Frontend: https://localhost:5174 (self-signed dev certificate)' -ForegroundColor Green
Write-Host 'Backend:  http://localhost:8000' -ForegroundColor Green
Write-Host ''
Write-Host 'Tip: Use ./start.ps1 -NoInstall for faster restarts.' -ForegroundColor DarkGray
