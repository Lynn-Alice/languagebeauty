@echo off
rem Open the site in a separate Chrome profile with the GPU blocklist ignored (demo machine, Windows).
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" goto nochrome
rem Save the flag in the demo profile, the same way chrome://flags stores it.
set "PROFILE=%TEMP%\demo-chrome-flags"
if not exist "%PROFILE%" mkdir "%PROFILE%"
if not exist "%PROFILE%\Local State" >"%PROFILE%\Local State" echo {"browser":{"enabled_labs_experiments":["ignore-gpu-blocklist"]}}
start "" "%CHROME%" --user-data-dir="%PROFILE%" --ignore-gpu-blocklist --no-first-run --no-default-browser-check --start-maximized "%~dp0index.html"
exit /b 0

:nochrome
echo Chrome not found.
pause
exit /b 1
