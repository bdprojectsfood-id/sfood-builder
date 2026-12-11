# Build one claude.ai zip per skill in dist/claude-ai/, and with -Sync update the
# skills already installed in ~/.claude/skills/ (never installs a new one).
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build.ps1 [-Sync]
param([switch]$Sync)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist\claude-ai'
New-Item -ItemType Directory -Force $dist | Out-Null
$skills = Get-ChildItem (Join-Path $root 'skills') -Directory
# Support plugins: every plugins/<plugin>/skills/<skill> folder.
$support = @(Get-ChildItem (Join-Path $root 'plugins') -Directory -ErrorAction SilentlyContinue |
  ForEach-Object { Get-ChildItem (Join-Path $_.FullName 'skills') -Directory -ErrorAction SilentlyContinue })
$supportDist = Join-Path $dist 'pendukung'
$bad = 0

# One zip per skill folder, entries "name/..." with forward slashes.
# Compress-Archive in PowerShell 5.1 writes backslashes; do not use it.
function Build-Zips($folders, $outDir) {
  New-Item -ItemType Directory -Force $outDir | Out-Null
  foreach ($d in $folders) {
    $zip = Join-Path $outDir "$($d.Name).zip"
    if (Test-Path $zip) { Remove-Item $zip -Confirm:$false }
    $z = [System.IO.Compression.ZipFile]::Open($zip, 'Create')
    try {
      foreach ($f in Get-ChildItem $d.FullName -Recurse -File) {
        $rel = $d.Name + '/' + $f.FullName.Substring($d.FullName.Length + 1).Replace('\', '/')
        [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, $f.FullName, $rel)
      }
    } finally { $z.Dispose() }
    Write-Output "zip  $(Split-Path $outDir -Leaf)/$($d.Name).zip"
  }
  # Zips whose skill folder is gone (renamed or removed skill).
  foreach ($z in Get-ChildItem $outDir -Filter *.zip) {
    if (@($folders).Name -notcontains $z.BaseName) {
      Remove-Item $z.FullName -Confirm:$false
      Write-Output "removed stale $($z.Name)"
    }
  }
}

Build-Zips $skills $dist
Build-Zips $support $supportDist

if ($Sync) {
  $inst = Join-Path $env:USERPROFILE '.claude\skills'
  foreach ($d in $skills) {
    $target = Join-Path $inst $d.Name
    if (-not (Test-Path $target)) { Write-Output "skip $($d.Name) (not installed)"; continue }
    # Mirror: clear the installed copy first, so files removed from the repo do not stay behind.
    Get-ChildItem $target -Force | Remove-Item -Recurse -Force -Confirm:$false
    Copy-Item (Join-Path $d.FullName '*') $target -Recurse -Force
    foreach ($f in Get-ChildItem $d.FullName -Recurse -File) {
      $t = Join-Path $target $f.FullName.Substring($d.FullName.Length + 1)
      if (-not (Test-Path $t) -or (Get-FileHash $f.FullName).Hash -ne (Get-FileHash $t).Hash) {
        Write-Output "MISMATCH $t"; $bad++
      }
    }
    Write-Output "sync $($d.Name)"
  }
}

if ($bad) { Write-Output "FAILED ($bad mismatches)"; exit 1 }
Write-Output 'OK'
