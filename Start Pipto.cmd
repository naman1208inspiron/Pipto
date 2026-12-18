@echo off
cd /d "%~dp0"
node build.mjs && node preview.mjs --open
if errorlevel 1 pause
