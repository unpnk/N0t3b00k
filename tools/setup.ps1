# [N0t3b00k] — first setup on a new computer. Nothing is installed system-wide and nothing goes to drive C:
# portable Node, the npm cache and the Electron download cache all live in .tools\ next to the project.
#   powershell -ExecutionPolicy Bypass -File tools\setup.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$tools = Join-Path $root '.tools'
$nodeVer = 'v24.22.3'
$nodeDir = Join-Path $tools 'node'
New-Item -ItemType Directory -Force $tools, (Join-Path $tools 'npm-cache'), (Join-Path $tools 'electron-cache'), (Join-Path $tools 'tmp') | Out-Null

if (-not (Test-Path (Join-Path $nodeDir 'node.exe'))) {
  $zip = Join-Path $tools "node-$nodeVer-win-x64.zip"
  Write-Host "Downloading portable Node $nodeVer ..."
  Invoke-WebRequest "https://nodejs.org/dist/$nodeVer/node-$nodeVer-win-x64.zip" -OutFile $zip
  Expand-Archive $zip -DestinationPath $tools -Force
  Rename-Item (Join-Path $tools "node-$nodeVer-win-x64") 'node'
  Remove-Item $zip
}

# keep every cache inside the project
$env:npm_config_cache = Join-Path $tools 'npm-cache'
$env:ELECTRON_CACHE = Join-Path $tools 'electron-cache'
$env:electron_config_cache = Join-Path $tools 'electron-cache'
$env:TEMP = Join-Path $tools 'tmp'; $env:TMP = $env:TEMP
$env:PATH = "$nodeDir;$env:PATH"

Push-Location $root
try { & (Join-Path $nodeDir 'npm.cmd') ci --no-audit --no-fund } finally { Pop-Location }
Write-Host ''
Write-Host 'Done. Run the app:  N0t3b00k.cmd  (or N0t3b00k.vbs without a console)'
Write-Host 'Tests:              .tools\node\node.exe tests\run.js   then   .tools\node\node.exe tests\ui.js'
Write-Host 'Build portable exe: .tools\node\node.exe tools\build.js --out F:\N0t3b00k'
