@echo off
chcp 65001 >nul
title Omyrava Studio - Yapay zeka ornek uretimi
cd /d "%~dp0"
setlocal EnableExtensions
set "HF_HOME=%~dp0ai\hf-cache"
set "PY=%~dp0ai\.venv\Scripts\python.exe"
if exist ".env" (
  for /f "usebackq eol=# tokens=1,* delims==" %%a in (".env") do if /i "%%a"=="HF_TOKEN" set "HF_TOKEN=%%b"
)
echo Baglama ve Viking ornekleri uretiliyor (6 x 60 sn)... Kayit: ai\ornek.log
"%PY%" "%~dp0ai\omyrava_ai.py" --batch "%~dp0ai\ornek-istek.json" > "%~dp0ai\ornek.log" 2>&1
echo Bitti. Dosyalar: ai\ornek\
timeout /t 5 >nul
