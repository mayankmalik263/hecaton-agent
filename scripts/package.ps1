# Makes the download for other computers: dist\Hecaton-Agent-<version>-windows-x64.zip and its SHA-256 value.
# It has its own Python and packages. GitHub runs this script for each release (.github/workflows/release.yml).
$ErrorActionPreference = "Stop"
function Assert-Ok($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed." } }
$root = Split-Path -Parent $PSScriptRoot
$desktop = Join-Path $root "apps\desktop"
$backend = Join-Path $root "apps\backend"
$version = (Get-Content (Join-Path $root "package.json") -Raw | ConvertFrom-Json).version
$dist = Join-Path $root "dist"
$app = Join-Path $dist "Hecaton Agent"
if (Test-Path $dist) { Remove-Item $dist -Recurse -Force }
New-Item -ItemType Directory $app | Out-Null

Write-Host "1/4 Pages and program"
$env:AGENT_FLEET_APP = "1"
try { pnpm --dir $root --filter "@agent-fleet/web" build } finally { Remove-Item Env:AGENT_FLEET_APP }
Assert-Ok "The dashboard build"
cargo build --release --locked --manifest-path (Join-Path $desktop "Cargo.toml")
Assert-Ok "The app build"
Copy-Item (Join-Path $desktop "target\release\Hecaton-Agent.exe") (Join-Path $app "Hecaton Agent.exe")

Write-Host "2/4 Python"
$found = uv python find 3.12
Assert-Ok "The search for Python 3.12"
$base = & $found -c "import sys; print(sys.base_prefix)"
$python = Join-Path $app "python"
robocopy $base $python /E /NFL /NDL /NJH /NJS /NP /XD (Join-Path $base "Lib\site-packages") (Join-Path $base "Lib\test") (Join-Path $base "Lib\idlelib") (Join-Path $base "Lib\tkinter") (Join-Path $base "Scripts") (Join-Path $base "include") (Join-Path $base "libs") (Join-Path $base "tcl") (Join-Path $base "Doc") (Join-Path $base "Tools") __pycache__ /XF *.pdb EXTERNALLY-MANAGED | Out-Null
if ($LASTEXITCODE -ge 8) { throw "The copy of Python failed." }
$packages = Join-Path $python "Lib\site-packages"
New-Item -ItemType Directory -Force $packages | Out-Null
$list = Join-Path $dist "requirements.txt"
uv export --quiet --frozen --no-dev --no-emit-project --directory $backend --output-file $list | Out-Null
Assert-Ok "The list of packages"
uv pip install --quiet --python (Join-Path $python "python.exe") --target $packages --link-mode copy --requirement $list
Assert-Ok "The install of the packages"
Remove-Item $list
# The engine is found from every folder, also by the helpers that start with "python -I".
[IO.File]::WriteAllText((Join-Path $packages "hecaton.pth"), "../../../apps/backend`n")

Write-Host "3/4 Engine"
foreach ($folder in "apps\backend\agent_fleet", "apps\backend\migrations", ".claude\agents", "skills", "vendor", "apps\desktop\icons") {
  robocopy (Join-Path $root $folder) (Join-Path $app $folder) /E /NFL /NDL /NJH /NJS /NP /XD __pycache__ node_modules | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "The copy of $folder failed." }
}
foreach ($file in "apps\backend\alembic.ini", "LICENSE", "docs\THIRD_PARTY.md") {
  $to = Join-Path $app $file
  New-Item -ItemType Directory -Force (Split-Path -Parent $to) | Out-Null
  Copy-Item (Join-Path $root $file) $to
}
Push-Location $dist
try {
  & (Join-Path $python "python.exe") -B -I -c "import agent_fleet.desktop, agent_fleet.mcp.server, agent_fleet.scraping.server"
  Assert-Ok "The check of the engine"
} finally { Pop-Location }

Write-Host "4/4 Zip"
$zip = Join-Path $dist "Hecaton-Agent-$version-windows-x64.zip"
& "$env:SystemRoot\System32\tar.exe" -a -c -f $zip -C $dist "Hecaton Agent"
Assert-Ok "The zip"
$hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
[IO.File]::WriteAllText("$zip.sha256", "$hash  $(Split-Path -Leaf $zip)`n")
Write-Host ("Made: {0} ({1:n0} MB)" -f $zip, ((Get-Item $zip).Length / 1MB))
exit 0
