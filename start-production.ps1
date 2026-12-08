# One-click Production Build & Start Script for NEXORA POS Web
$ErrorActionPreference = "Stop"
if (Test-Path "C:\Users\ALPHA TECH\nodejs\node.exe") {
  $env:PATH = "C:\Users\ALPHA TECH\nodejs;" + $env:PATH
}
Set-Location "$PSScriptRoot\apps\web"
Write-Host "Building NEXORA POS Web for production..." -ForegroundColor Cyan
pnpm exec next build
Write-Host "Starting NEXORA POS Web on http://localhost:3000 ..." -ForegroundColor Green
pnpm exec next start -p 3000
