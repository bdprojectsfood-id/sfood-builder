# Install every plugin the team flow uses, in Claude Code (user scope).
# Run once, and again to update:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-all.ps1 [-WithOptional] [-SkipSupport]
# -WithOptional  also installs caveman and context-mode (token savers).
# -SkipSupport   skips the 14 support plugins in plugins/ (use it if you already
#                have them from claude.ai "My Uploads"; two copies both trigger).
param([switch]$WithOptional, [switch]$SkipSupport)

if (-not (Get-Command claude -ErrorAction SilentlyContinue)) {
  Write-Output 'Claude Code CLI (claude) not found. Install Claude Code first.'; exit 1
}

# Marketplace id = the "name" in that repo's .claude-plugin/marketplace.json.
$markets = [ordered]@{
  'sfood-builder'              = 'https://github.com/bdprojectsfood-id/sfood-builder.git'
  'knowledge-work-plugins'     = 'https://github.com/anthropics/knowledge-work-plugins.git'
  'bmad'                       = 'https://github.com/bmad-code-org/bmad-plugins.git'
  'smart-platform-marketplace' = 'https://smart.shopee.io/plugins/marketplace.git'
}
if ($WithOptional) {
  $markets['caveman'] = 'https://github.com/JuliusBrussee/caveman.git'
  $markets['context-mode'] = 'https://github.com/mksglu/context-mode.git'
}

$plugins = @(
  'sfood-builder@sfood-builder',
  'bmad-method@bmad',
  'smart-platform@smart-platform-marketplace',
  'engineering@knowledge-work-plugins',
  'design@knowledge-work-plugins',
  'product-management@knowledge-work-plugins'
)
if (-not $SkipSupport) {
  $plugins += @('gas-pro-api', 'gas-pro-api-2', 'gas-instant-ux-pro', 'gas-doc-engine', 'gas-migrasi-database',
    'gas-notifikasi-wa-crm', 'gas-rahasia-script-properties', 'gas-tagihan-pembayaran', 'prd-for-gas',
    'prd-to-wireframe', 'wireframe-to-uiux', 'web-automation-builder', 'diagram-design',
    'github-pages-deploy-guide') | ForEach-Object { "$_@sfood-builder" }
}
if ($WithOptional) { $plugins += @('caveman@caveman', 'context-mode@context-mode') }

$failed = @()
foreach ($id in $markets.Keys) {
  # Add when missing; update when already there (so a rerun picks up new versions).
  & claude plugin marketplace add $markets[$id] 2>&1 | Out-Null
  & claude plugin marketplace update $id 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { $failed += "marketplace $id"; Write-Output "FAIL marketplace $id ($($markets[$id]))" }
  else { Write-Output "ok   marketplace $id" }
}
foreach ($p in $plugins) {
  & claude plugin install $p 2>&1 | Out-Null
  & claude plugin update $p 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { $failed += $p; Write-Output "FAIL $p" } else { Write-Output "ok   $p" }
}

if ($failed.Count) {
  Write-Output "Done with $($failed.Count) failures. smart.shopee.io needs the office network or VPN; private GitHub repos need read access."
  exit 1
}
Write-Output 'OK. Start a new Claude Code session to load the plugins.'
