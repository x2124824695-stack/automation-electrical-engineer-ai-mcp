[CmdletBinding()]
param(
    [string]$SkillsDirectory,
    [switch]$UpdateExisting,
    [string[]]$Name
)

$ErrorActionPreference = 'Stop'
if (-not $SkillsDirectory) {
    $codexRoot = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $env:USERPROFILE '.codex' }
    $SkillsDirectory = Join-Path $codexRoot 'skills'
}

$sourceRoot = Join-Path $PSScriptRoot 'skills'
$available = @(Get-ChildItem -LiteralPath $sourceRoot -Directory | Where-Object {
    Test-Path -LiteralPath (Join-Path $_.FullName 'SKILL.md') -PathType Leaf
})
foreach ($requested in $Name) {
    if ($requested -notin $available.Name) { throw "Unknown skill: $requested" }
}
$sources = foreach ($skill in $available) {
    if ($Name -and $skill.Name -notin $Name) { continue }
    Get-ChildItem -LiteralPath $skill.FullName -File -Recurse | Where-Object {
        $_.Extension -notin '.pyc', '.pyo', '.log' -and $_.FullName -notmatch '[\\/]__pycache__[\\/]'
    }
}
$installed = 0
$skipped = 0
foreach ($source in $sources) {
    $relative = $source.FullName.Substring($sourceRoot.Length + 1)
    $target = Join-Path $SkillsDirectory $relative
    if (Test-Path -LiteralPath $target -PathType Leaf) {
        if ((Get-FileHash -LiteralPath $source.FullName).Hash -eq (Get-FileHash -LiteralPath $target).Hash) { continue }
        if (-not $UpdateExisting) {
            Write-Warning "Keeping locally different file: $relative"
            $skipped++
            continue
        }
    }
    $parent = Split-Path -Parent $target
    [IO.Directory]::CreateDirectory($parent) | Out-Null
    Copy-Item -LiteralPath $source.FullName -Destination $target -Force
    $installed++
}
Write-Output "Skills directory: $SkillsDirectory (copied $installed files, kept $skipped local changes)"
