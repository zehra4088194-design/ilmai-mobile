@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "ERRORLEVEL="
title ilmAI Online - E drive build
set "PROJECT=E:\ilmai-mobile"
set "WORK=E:\ilmAI-Build"
set "npm_config_cache=%WORK%\npm-cache"
set "npm_config_logs_dir=%WORK%\npm-logs"
set "npm_config_update_notifier=false"
set "TEMP=%WORK%\temp"
set "TMP=%TEMP%"
set "TMPDIR=%TEMP%"
set "NODE_COMPILE_CACHE=%WORK%\node-compile"
set "OLD_CACHE=%LOCALAPPDATA%\npm-cache"

echo.
echo ilmAI Online   /   online.ilmai.app   /   EAS cloud build
echo This session uses the E drive. No Windows settings will be changed.
echo.
if not exist "E:\" goto noDrive
for %%D in ("%npm_config_cache%" "%npm_config_logs_dir%" "%TEMP%" "%NODE_COMPILE_CACHE%") do if not exist "%%~D\" mkdir "%%~D"
for %%D in ("%npm_config_cache%" "%npm_config_logs_dir%" "%TEMP%" "%NODE_COMPILE_CACHE%") do if not exist "%%~D\" goto noDrive
cd /d "%WORK%" || goto noDrive
where node.exe >nul 2>&1 || goto noNode
where npm.cmd >nul 2>&1 || goto noNode
node -e "const f=require('fs'),os=require('os'),p=require('path');for(const d of [os.tmpdir(),process.env.npm_config_cache,process.env.npm_config_logs_dir,process.env.NODE_COMPILE_CACHE]){if(!f.realpathSync.native(d).toUpperCase().startsWith('E:\\'))throw Error('Expected an E drive folder');const t=f.mkdtempSync(p.join(d,'write-check-'));f.rmdirSync(t)}console.log('Temp folder  '+os.tmpdir())"
if not "%errorlevel%"=="0" goto noDrive
echo npm cache    %npm_config_cache%
echo npm logs     %npm_config_logs_dir%
call :space

rem Cleanup is opt-in and restricted to the current user's default C drive cache.
if not defined LOCALAPPDATA goto build
if /i not "%LOCALAPPDATA:~0,3%"=="C:\" goto build
if not exist "%OLD_CACHE%\_cacache\" if not exist "%OLD_CACHE%\_npx\" goto build
echo.
echo Optional cleanup of shared downloads in "%OLD_CACHE%"
echo Close other npm and npx tasks first. Other projects may need to download packages again.
echo Installed programs, project files, login details and your Windows Temp folder stay in place.
choice /c YN /n /m "Clear shared npm and npx cache on C? [Y/N] "
if "%errorlevel%"=="2" goto build
if not "%errorlevel%"=="1" goto stop
node -e "const f=require('fs'),p=require('path'),b=process.env.OLD_CACHE; if(p.resolve(b).toLowerCase()!==p.resolve(process.env.USERPROFILE,'AppData','Local','npm-cache').toLowerCase())process.exit(1);for(const d of [b,p.join(b,'_cacache'),p.join(b,'_npx')])if(f.existsSync(d)&&(!f.lstatSync(d).isDirectory()||f.realpathSync.native(d).toLowerCase()!==p.resolve(d).toLowerCase()))process.exit(1)"
if not "%errorlevel%"=="0" goto skipCleanup
if not exist "%OLD_CACHE%\_cacache\" goto npxCleanup
echo Clearing cached npm packages. The npm --force warning is expected for this step.
call npm.cmd cache clean --force --cache="%OLD_CACHE%"
if not "%errorlevel%"=="0" goto cleanupIssue
if exist "%OLD_CACHE%\_cacache\" goto cleanupIssue
echo npm package cache cleared.
:npxCleanup
if not exist "%OLD_CACHE%\_npx\" goto afterCleanup
call npm.cmd cache npx rm --force --cache="%OLD_CACHE%"
if not "%errorlevel%"=="0" goto cleanupIssue
if exist "%OLD_CACHE%\_npx\" goto cleanupIssue
echo npx cache cleared.
goto afterCleanup

:skipCleanup
echo Cleanup skipped. The old folder is redirected or outside the expected profile.
goto build
:cleanupIssue
echo Cleanup may be incomplete. Close other npm tasks and check the message above.
echo Some older npm versions lack the npx cleanup command. No manual folder deletion attempted.
:afterCleanup
call :space

:build
echo.
echo Build project    %PROJECT%
echo Y will refresh node_modules using npm ci and send the project to Expo for an Android AAB.
echo Use the existing upload key for an existing Play app. No Google Play upload runs here.
choice /c YN /n /m "Start the Online build now? [Y/N] "
if not "%errorlevel%"=="1" goto stop
if not exist "%PROJECT%\" goto wrongProject
cd /d "%PROJECT%" || goto wrongProject
for %%F in (package.json package-lock.json app.json eas.json scripts\preflight-online-release.cjs) do if not exist "%%F" goto wrongProject
node -e "const f=require('fs'),p=require('./package.json'),a=require('./app.json'),e=require('./eas.json');if(!f.realpathSync.native('.').toUpperCase().startsWith('E:\\')||p.name!=='ilmai-mobile'||a.expo?.android?.package!=='online.ilmai.app'||a.expo?.extra?.eas?.projectId!=='e2a85347-3e1d-4437-8087-675bf6eefa9f'||a.expo?.owner!=='ilmais-team'||e.build?.production?.android?.buildType!=='app-bundle'||e.build?.production?.environment!=='production'||e.build?.production?.credentialsSource!=='remote'||e.cli?.appVersionSource!=='remote'||e.build?.production?.autoIncrement!==true||e.build?.production?.env?.EXPO_PUBLIC_BILLING_MODE!=='play')process.exit(1);if(f.existsSync('node_modules')&&f.lstatSync('node_modules').isSymbolicLink())process.exit(1)"
if not "%errorlevel%"=="0" goto wrongProject
where npx.cmd >nul 2>&1 || goto noNode
echo Installing dependencies in %PROJECT%\node_modules ...
call npm.cmd ci --cache="%npm_config_cache%" --no-fund --no-audit
if not "%errorlevel%"=="0" goto installFailed
echo Installation complete. Checking cloud release prerequisites before long validation ...
rem ZIP checkouts use the existing app config and archive; never initialize a replacement Git/Expo project.
if not exist ".git" set "EAS_NO_VCS=1"
if "%EAS_NO_VCS%"=="1" set "EAS_PROJECT_ROOT=%PROJECT%"
echo Checking the existing Expo account. If not logged in, run npx eas-cli@latest login separately.
call npx.cmd --yes eas-cli@latest whoami || goto easFailed

rem Production EAS profile carries the verified Online public SDK key. Do not inject a shell override.
set "EXPO_PUBLIC_REVENUECAT_ANDROID_KEY="
node scripts\preflight-online-release.cjs revenuecat || goto validationFailed

:versionCheck
set "PLAY_LATEST="
set /p "PLAY_LATEST=Enter the highest versionCode already uploaded to Play (all tracks; 0 for a new app): "
node -e "const x=process.env.PLAY_LATEST;if(!/^\d+$/.test(x)||!Number.isSafeInteger(Number(x))||Number(x)>=2100000000)process.exit(1)"
if not "%errorlevel%"=="0" goto versionCheck
:readVersion
set "VERSION_JSON=%TEMP%\ilmai-online-version-%RANDOM%-%RANDOM%.json"
call npx.cmd --yes eas-cli@latest build:version:get --platform android --profile production --json > "%VERSION_JSON%"
if not "%errorlevel%"=="0" goto versionQueryFailed
node scripts\preflight-online-release.cjs version
set "VERSION_RESULT=%errorlevel%"
del /q "%VERSION_JSON%" >nul 2>&1
if "%VERSION_RESULT%"=="0" goto credentialsCheck
if not "%VERSION_RESULT%"=="2" goto easFailed
echo.
echo Expo will prompt you for the remote versionCode. Enter the highest Play versionCode above, or a higher value.
echo For a new app, the floor is 1. A higher existing EAS counter must never be lowered.
choice /c YN /n /m "Set the remote versionCode now and recheck in this session? [Y/N] "
if not "%errorlevel%"=="1" goto stop
call npx.cmd --yes eas-cli@latest build:version:set --platform android --profile production || goto easFailed
goto readVersion
:versionQueryFailed
del /q "%VERSION_JSON%" >nul 2>&1
goto easFailed

:credentialsCheck
echo.
echo Compare the Android keystore SHA-256 fingerprint with the UPLOAD key certificate shown in Play Console.
echo In the EAS credential menu you MUST select production (not development or preview), then VIEW existing credentials only.
echo Do NOT generate, remove, reset or replace your upload keystore. Exit the menu after checking.
call npx.cmd --yes eas-cli@latest credentials --platform android || goto easFailed
choice /c YN /n /m "Did you select production AND verify its existing upload key against Play Console? [Y/N] "
if not "%errorlevel%"=="1" goto stop

echo Cloud prerequisites verified. Running local release checks ...
call npm.cmd run test:release || goto validationFailed
call npm.cmd run typecheck || goto validationFailed
call npm.cmd run lint || goto validationFailed
call npm.cmd test -- --runInBand || goto validationFailed
call npx.cmd expo export --platform android || goto validationFailed

echo Starting signed Expo EAS Build with credentials frozen. No Play upload will be performed.
call npx.cmd --yes eas-cli@latest build --platform android --profile production --non-interactive --freeze-credentials
if not "%errorlevel%"=="0" goto easFailed
echo Open the Expo build link above for the AAB and save the download on E.
echo Before uploading, verify the AAB signer, package and versionCode:
echo See docs\ANDROID_RELEASE.md for the Verify-Aab.ps1 command.
goto done

:space
node -e "const f=require('fs');for(const d of ['C:/','E:/']){try{const v=f.statfsSync(d);console.log(d[0]+' drive free  '+(v.bavail*v.bsize/1073741824).toFixed(2)+' GiB')}catch{console.log('Check '+d[0]+' drive space in File Explorer.')}}"
exit /b 0

:noDrive
echo Cannot use the E drive folders. Check free space and write permissions on E.
goto failed
:noNode
echo Node.js, npm and npx are required. Check PATH and reopen Command Prompt.
goto failed
:wrongProject
echo Check E:\ilmai-mobile and its package.json, lockfile, app.json and eas.json.
echo Only the Online app is supported. Do not use a linked node_modules folder.
goto failed
:installFailed
echo Dependency installation failed. EAS was skipped. Read the first npm error above.
goto failed
:validationFailed
echo Release checks failed. No EAS build was started.
goto failed
:easFailed
echo Check the Expo messages above for the build status.
:failed
echo npm logs are under %npm_config_logs_dir%
call :space
pause
exit /b 1
:stop
echo No new EAS build was started.
:done
pause
exit /b 0
