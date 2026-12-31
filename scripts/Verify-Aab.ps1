param(
  [Parameter(Mandatory=$true)][string]$Aab,
  [Parameter(Mandatory=$true)][string]$UploadSha256,
  [Parameter(Mandatory=$true)][ValidateRange(0,2099999999)][long]$LatestPlayVersionCode,
  [Parameter(Mandatory=$true)][string]$BundletoolJar
)
$ErrorActionPreference = 'Stop'
$Aab = (Resolve-Path -LiteralPath $Aab).Path
$BundletoolJar = (Resolve-Path -LiteralPath $BundletoolJar).Path
if ([IO.Path]::GetExtension($Aab) -ine '.aab') { throw 'Expected an Android App Bundle (.aab).' }
if (-not (Get-Command jarsigner.exe -ErrorAction SilentlyContinue)) { throw 'Install JDK 17 or newer and add bin to PATH.' }
$expected = ($UploadSha256 -replace '[:\s]', '').ToUpperInvariant()
if ($expected -notmatch '^[0-9A-F]{64}$') { throw 'Enter the SHA-256 of the UPLOAD key certificate, not the app signing certificate.' }
$verified = (& jarsigner.exe '-J-Duser.language=en' '-J-Duser.country=US' -verify $Aab 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0 -or $verified -notmatch '(?im)^jar verified\.') { throw 'AAB JAR signature verification failed.' }
$cert = (& keytool.exe '-J-Duser.language=en' '-J-Duser.country=US' -printcert -jarfile $Aab 2>&1 | Out-String)
if ($LASTEXITCODE -ne 0) { throw 'Cannot read bundle signing certificate.' }
$matches = [regex]::Matches($cert, '(?im)^\s*SHA256:\s*([A-F0-9:]+)')
if ($matches.Count -ne 1) { throw 'Expected one upload certificate; inspect the signer manually.' }
$actual = ($matches[0].Groups[1].Value -replace ':', '').ToUpperInvariant()
if ($actual -ne $expected) { throw 'AAB signer does not match the Play Upload key certificate. Do not upload.' }
$package = (& java.exe -jar $BundletoolJar dump manifest "--bundle=$Aab" '--xpath=/manifest/@package' 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $package -ne 'online.ilmai.app') { throw "Wrong or unreadable application package: $package" }
$raw = (& java.exe -jar $BundletoolJar dump manifest "--bundle=$Aab" '--xpath=/manifest/@android:versionCode' 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $raw -notmatch '^\d+$') { throw 'Unable to read AAB versionCode.' }
$version = [long]$raw
if ($version -le $LatestPlayVersionCode) { throw "VersionCode $version must exceed your latest uploaded Play versionCode ($LatestPlayVersionCode)." }
& node.exe (Join-Path $PSScriptRoot "verify-android-startup.cjs") $Aab
if ($LASTEXITCODE -ne 0) { throw "Android Room startup constructor verification failed. Do not upload." }
Write-Host "VERIFIED: signed Online AAB, package $package, versionCode $version, existing Play upload certificate matches."
Write-Host "Bundle: $Aab"
