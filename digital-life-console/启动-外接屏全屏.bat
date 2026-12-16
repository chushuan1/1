@echo off
chcp 65001 >nul
rem 数字生命控制台 - 在外接屏(1920x1080, 0,0)上用 Chrome 无边框全屏启动
set "CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" (
  echo Chrome not found. Open index.html manually in Edge/Chrome.
  pause
  exit /b 1
)
start "" "%CHROME%" --kiosk --window-position=0,0 --window-size=1920,1080 --user-data-dir="%LOCALAPPDATA%\DigitalLifeConsole" "file:///E:/2/digital-life-console/index.html"
