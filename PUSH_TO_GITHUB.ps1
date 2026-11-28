$ErrorActionPreference = 'Stop'

$RepoUrl = 'https://github.com/zehra4088194-design/ilmai-mobile..git'
$SourceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$Target = Join-Path $env:TEMP ("ilmai-mobile-push-" + [guid]::NewGuid().ToString('N'))

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw 'Git is not installed. Install Git for Windows, then run this script again.'
}

Write-Host 'Cloning the Ilm AI mobile repository...' -ForegroundColor Cyan
git clone $RepoUrl $Target
if ($LASTEXITCODE -ne 0) { throw 'Git clone failed. Check your internet connection and GitHub access.' }

$skip = @('.git', 'node_modules', '.expo', 'dist')
Get-ChildItem -LiteralPath $SourceRoot -Force | Where-Object { $skip -notcontains $_.Name -and $_.Name -ne 'PUSH_TO_GITHUB.ps1' } | ForEach-Object {
  Copy-Item -LiteralPath $_.FullName -Destination $Target -Recurse -Force
}

# Remove the temporary bootstrap workflow/files from the initially empty repository.
$bootstrapWorkflow = Join-Path $Target '.github/workflows/materialize-seed.yml'
if (Test-Path $bootstrapWorkflow) { Remove-Item -LiteralPath $bootstrapWorkflow -Force }
$seedFolder = Join-Path $Target '.seed'
if (Test-Path $seedFolder) { Remove-Item -LiteralPath $seedFolder -Recurse -Force }

git -C $Target add -A
if ($LASTEXITCODE -ne 0) { throw 'Git add failed.' }

$changes = git -C $Target status --porcelain
if (-not $changes) {
  Write-Host 'The GitHub repository already matches this source package.' -ForegroundColor Green
  exit 0
}

git -C $Target -c user.name='Ilm AI Mobile Setup' -c user.email='mobile-setup@users.noreply.github.com' commit -m 'feat: connect native app to production Supabase and API'
if ($LASTEXITCODE -ne 0) { throw 'Git commit failed.' }

git -C $Target push origin HEAD:main
if ($LASTEXITCODE -ne 0) { throw 'Git push failed. Confirm GitHub authentication and write access to ilmai-mobile.' }

Write-Host ''
Write-Host 'Mobile source pushed successfully to main.' -ForegroundColor Green
git -C $Target rev-parse HEAD
Write-Host "Working copy: $Target"
