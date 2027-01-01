# Builds the Windows app and puts it in the Start menu. Run it again after a change of the code.
# The app uses this folder: its Python environment (scripts\setup.ps1 makes it) and its data.
param([switch]$NoShortcut)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$desktop = Join-Path $root "apps\desktop"
$bin = Join-Path $desktop "bin"
$exe = Join-Path $bin "Hecaton Agent.exe"

if (-not (Test-Path (Join-Path $root "apps\backend\.venv\Scripts\python.exe"))) { throw "Run scripts\setup.ps1 first." }
if (Get-Process -Name "Hecaton Agent", "Agent Fleet" -ErrorAction SilentlyContinue) { throw "Hecaton Agent is open. Right-click its icon near the clock, choose Quit, and run this again." }

$env:AGENT_FLEET_APP = "1"
try { pnpm --dir $root --filter "@agent-fleet/web" build } finally { Remove-Item Env:AGENT_FLEET_APP }
if ($LASTEXITCODE -ne 0) { throw "The dashboard build failed." }
cargo build --release --manifest-path (Join-Path $desktop "Cargo.toml")
if ($LASTEXITCODE -ne 0) { throw "The app build failed." }
New-Item -ItemType Directory -Force $bin | Out-Null
Copy-Item (Join-Path $desktop "target\release\Hecaton-Agent.exe") $exe -Force
Write-Host "Built: $exe"

# The app had the name Agent Fleet before.
Remove-Item (Join-Path $bin "Agent Fleet.exe"), (Join-Path ([Environment]::GetFolderPath("Programs")) "Agent Fleet.lnk") -ErrorAction SilentlyContinue

if (-not $NoShortcut) {
  $link = Join-Path ([Environment]::GetFolderPath("Programs")) "Hecaton Agent.lnk"
  $shortcut = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
  $shortcut.TargetPath = $exe
  $shortcut.WorkingDirectory = $root
  $shortcut.Description = "Hecaton Agent"
  $shortcut.Save()
  Write-Host "In the Start menu: Hecaton Agent"
}
