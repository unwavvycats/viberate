<#
.SYNOPSIS
  Checks the prerequisites for building VibeRate and installs its npm + pip dependencies.

.DESCRIPTION
  Run from the repo root:
    powershell -ExecutionPolicy Bypass -File scripts\setup.ps1 -CheckOnly   # just report
    powershell -ExecutionPolicy Bypass -File scripts\setup.ps1              # report, then npm install + pip install

  It never installs Node, Python or Git itself. If something is missing it prints the
  winget command to install it and exits with code 1.
#>
param(
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$problems = New-Object System.Collections.Generic.List[string]

function Write-Ok($msg)   { Write-Host "  [ok]   $msg" -ForegroundColor Green }
function Write-Bad($msg)  { Write-Host "  [miss] $msg" -ForegroundColor Red }
function Write-Warn2($msg){ Write-Host "  [warn] $msg" -ForegroundColor Yellow }

Write-Host ""
Write-Host "VibeRate prerequisite check" -ForegroundColor Cyan
Write-Host ""

# --- Windows 64-bit -----------------------------------------------------------
if ([Environment]::Is64BitOperatingSystem) {
  Write-Ok "Windows 64-bit ($([Environment]::OSVersion.VersionString))"
} else {
  Write-Bad "64-bit Windows is required"
  $problems.Add("Use a 64-bit Windows 10/11 PC.")
}

# --- Git ----------------------------------------------------------------------
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
  Write-Ok ("Git " + ((git --version) -replace 'git version ', ''))
} else {
  Write-Bad "Git not found"
  $problems.Add("Install Git:      winget install Git.Git")
}

# --- Node.js >= 20 ------------------------------------------------------------
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
  $nodeVer = (node --version).TrimStart('v')
  $nodeMajor = [int]($nodeVer.Split('.')[0])
  if ($nodeMajor -ge 20) {
    Write-Ok "Node.js $nodeVer"
  } else {
    Write-Bad "Node.js $nodeVer is too old (need 20+)"
    $problems.Add("Upgrade Node.js:  winget install OpenJS.NodeJS.LTS")
  }
  if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Bad "npm not found (it normally ships with Node.js)"
    $problems.Add("Reinstall Node.js: winget install OpenJS.NodeJS.LTS")
  }
} else {
  Write-Bad "Node.js not found"
  $problems.Add("Install Node.js:  winget install OpenJS.NodeJS.LTS")
}

# --- Python >= 3.12, 64-bit, callable as 'python' ----------------------------
# The app spawns 'python -m sidecar.main' in dev mode and the build scripts call 'python',
# so it has to be 'python' on PATH (not only the 'py' launcher).
$pyInfo = $null
$pyCmd = Get-Command python -ErrorAction SilentlyContinue
if ($pyCmd) {
  try {
    $pyInfo = & python -c "import sys,struct;print('%d.%d.%d %d' % (sys.version_info[:3] + (struct.calcsize('P')*8,)))" 2>$null
  } catch { $pyInfo = $null }
}
if ($pyInfo -and ($pyInfo -match '^(\d+)\.(\d+)\.(\d+) (\d+)$')) {
  $pyMajor = [int]$Matches[1]; $pyMinor = [int]$Matches[2]; $pyBits = [int]$Matches[4]
  $pyVer = "$($Matches[1]).$($Matches[2]).$($Matches[3])"
  if ($pyMajor -lt 3 -or ($pyMajor -eq 3 -and $pyMinor -lt 12)) {
    Write-Bad "Python $pyVer is too old (need 3.12+)"
    $problems.Add("Install Python:   winget install Python.Python.3.14   (then open a new terminal)")
  } elseif ($pyBits -ne 64) {
    Write-Bad "Python $pyVer is 32-bit (need 64-bit)"
    $problems.Add("Install 64-bit Python: winget install Python.Python.3.14")
  } else {
    Write-Ok "Python $pyVer (64-bit) at $($pyCmd.Source)"
  }
} else {
  # A real Python may exist further down PATH, hidden behind the Store alias in WindowsApps.
  $realPy = Get-Command python -All -ErrorAction SilentlyContinue |
    Where-Object { $_.Source -notlike '*\WindowsApps\*' } | Select-Object -First 1
  if ($realPy) {
    Write-Bad "'python' opens the Microsoft Store alias, which hides the real Python at $($realPy.Source)"
    $problems.Add("Turn off the alias: Windows Settings > Apps > Advanced app settings > App execution aliases > switch OFF 'python.exe' and 'python3.exe' (then open a new terminal)")
  } elseif ($pyCmd -and $pyCmd.Source -like '*\WindowsApps\*') {
    Write-Bad "'python' is only the Microsoft Store alias, no real Python is installed"
    $problems.Add("Install Python:   winget install Python.Python.3.14   (then open a new terminal; if 'python' still opens the Store, turn off the python.exe alias in Settings > Apps > Advanced app settings > App execution aliases)")
  } else {
    Write-Bad "Python not found on PATH as 'python'"
    $problems.Add("Install Python:   winget install Python.Python.3.14   (then open a new terminal)")
  }
}

# --- Disk space ---------------------------------------------------------------
try {
  $drive = (Get-Item $repoRoot).PSDrive
  $freeGb = [math]::Round($drive.Free / 1GB, 1)
  if ($freeGb -ge 6) {
    Write-Ok "$freeGb GB free on $($drive.Name):"
  } else {
    Write-Warn2 "Only $freeGb GB free on $($drive.Name): (a full build needs about 6 GB)"
  }
} catch {
  Write-Warn2 "Could not read free disk space"
}

Write-Host ""

if ($problems.Count -gt 0) {
  Write-Host "Missing prerequisites. Install these, open a NEW terminal, and run this script again:" -ForegroundColor Red
  foreach ($p in $problems) { Write-Host "  - $p" }
  Write-Host ""
  exit 1
}

Write-Host "All prerequisites found." -ForegroundColor Green

if ($CheckOnly) {
  Write-Host ""
  exit 0
}

# --- Install project dependencies --------------------------------------------
Write-Host ""
Write-Host "Installing npm packages (npm install)..." -ForegroundColor Cyan
npm install
if ($LASTEXITCODE -ne 0) { Write-Host "npm install failed." -ForegroundColor Red; exit $LASTEXITCODE }

Write-Host ""
Write-Host "Installing Python packages (pip install -r requirements.txt)..." -ForegroundColor Cyan
python -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { Write-Host "pip install failed." -ForegroundColor Red; exit $LASTEXITCODE }

Write-Host ""
Write-Host "Done. Next steps:" -ForegroundColor Green
Write-Host "  npm run dev     # run from source (first launch downloads the 1.5 GB model)"
Write-Host "  npm run dist    # build the installer into release\"
Write-Host ""
