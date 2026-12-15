@echo off
title Save to GitHub
cd /d "%~dp0"
node scripts\github-save.js
pause
