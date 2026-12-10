# Jadmag plugins installer/updater for Hermes desktop.
# Pulls the latest version from GitHub and installs/updates all plugins.
# Safe to re-run: previous live versions are backed up first.
$ErrorActionPreference = 'Stop'

$RepoUrl  = 'https://github.com/jadmag007/jadmag-hermes-plugins.git'
$RepoName = 'jadmag-hermes-plugins'
$Hermes   = Join-Path $env:LOCALAPPDATA 'hermes'
$Cache    = Join-Path $Hermes 'jadmag-plugins-cache'
$Work     = Join-Path $Cache $RepoName
$Stamp    = Get-Date -Format 'yyyyMMdd-HHmmss'
$Backup   = Join-Path $Hermes "backups\jadmag-plugins-$Stamp"
$Desktop  = Join-Path $Hermes 'desktop-plugins'

function Find-Git {
    $cands = @()
    $cmd = Get-Command git -ErrorAction SilentlyContinue
    if ($cmd) { $cands += $cmd.Source }
    $cands += (Join-Path $env:ProgramFiles 'Git\cmd\git.exe')
    $pf86 = ${env:ProgramFiles(x86)}
    if ($pf86) { $cands += (Join-Path $pf86 'Git\cmd\git.exe') }
    foreach ($c in $cands) {
        if ($c -and (Test-Path $c)) {
            try {
                & $c --version *>$null
                if ($LASTEXITCODE -eq 0) { return $c }
            } catch { }
        }
    }
    return $null
}

function Get-ViaZip([string]$Dest) {
    $zip = Join-Path $env:TEMP ("$RepoName-$Stamp.zip")
    $tmp = Join-Path $env:TEMP ("$RepoName-$Stamp")
    $url = 'https://codeload.github.com/jadmag007/jadmag-hermes-plugins/zip/refs/heads/main'
    Write-Host "Downloading ZIP archive from GitHub..."
    Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Expand-Archive $zip $tmp -Force
    if (Test-Path $Dest) { Remove-Item $Dest -Recurse -Force }
    Move-Item (Join-Path $tmp "$RepoName-main") $Dest
    Remove-Item $zip -Force
    Remove-Item $tmp -Recurse -Force
}

New-Item -ItemType Directory -Force -Path $Cache | Out-Null
$git = Find-Git
$ok = $false
$useGit = $false
if ($git -and (-not (Test-Path $Work) -or (Test-Path (Join-Path $Work '.git')))) { $useGit = $true }
if ($useGit) {
    try {
        if (Test-Path (Join-Path $Work '.git')) {
            Write-Host "Updating local copy (git pull)..."
            & $git -C $Work pull --ff-only
        } else {
            Write-Host "Cloning repository..."
            & $git clone --depth 1 $RepoUrl $Work
        }
        if ($LASTEXITCODE -eq 0) { $ok = $true }
    } catch { $ok = $false }
}
if (-not $ok) {
    Write-Host "git is unavailable or failed - using ZIP download."
    Get-ViaZip $Work
}

$map = @(
    @{ Src = 'openrouter-cheap\plugin.js';        Dst = 'openrouter-cheap\plugin.js' },
    @{ Src = 'apelsinka-meter\plugin.js';         Dst = 'apelsinka-meter\plugin.js' },
    @{ Src = 'openrouter-usage\desktop\plugin.js'; Dst = 'openrouter-usage\plugin.js' }
)
foreach ($m in $map) {
    $src = Join-Path $Work $m.Src
    $dst = Join-Path $Desktop $m.Dst
    if (Test-Path $dst) {
        $bdir = Join-Path $Backup (Split-Path $m.Dst)
        New-Item -ItemType Directory -Force -Path $bdir | Out-Null
        Copy-Item $dst (Join-Path $Backup $m.Dst) -Force
    }
    New-Item -ItemType Directory -Force -Path (Split-Path $dst) | Out-Null
    Copy-Item $src $dst -Force
    Write-Host "installed: desktop-plugins\$($m.Dst)"
}

$agentSrc = Join-Path $Work 'openrouter-usage\agent'
$agentDst = Join-Path $Hermes 'plugins\openrouter-usage'
if ((Test-Path $agentDst) -and (Test-Path (Join-Path $agentDst 'plugin.yaml'))) {
    New-Item -ItemType Directory -Force -Path $Backup | Out-Null
    Copy-Item $agentDst (Join-Path $Backup 'agent-backup') -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $agentDst | Out-Null
Copy-Item (Join-Path $agentSrc '*') $agentDst -Recurse -Force
Write-Host "installed: plugins\openrouter-usage (agent backend)"

Write-Host ""
Write-Host "Done. Previous versions (if any) backed up to: $Backup"
Write-Host "Restart Hermes (or click the dev-reload button) to load the updated plugins."
