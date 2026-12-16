@echo off
chcp 65001 >nul
rem 把壁纸复制到 Wallpaper Engine 本地项目目录
set "SRC=%~dp0"
set "DST=D:\steam\steamapps\common\wallpaper_engine\projects\myprojects\digital-life-console"
if not exist "D:\steam\steamapps\common\wallpaper_engine\projects\myprojects" (
  echo Wallpaper Engine myprojects dir not found: %DST%
  pause
  exit /b 1
)
if not exist "%DST%" mkdir "%DST%"
robocopy "%SRC%." "%DST%" /E /XD .git /NFL /NDL /NJH /NJS /NP >nul
echo.
echo Installed to: %DST%
echo Restart Wallpaper Engine, then in Installed choose "Digital Life Simulator".
pause
