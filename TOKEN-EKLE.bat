@echo off
chcp 65001 >nul
title Omyrava Studio - Hugging Face anahtari ekle
cd /d "%~dp0"
setlocal EnableExtensions DisableDelayedExpansion
echo ============================================
echo   HUGGING FACE ANAHTARINI EKLE
echo ============================================
echo Anahtar yalnizca bu bilgisayardaki .env dosyasina yazilir.
echo.
if not exist ".env" (
  echo HATA: .env dosyasi yok. Once KUR.bat'i calistir.
  goto :son
)
findstr /b /i "HF_TOKEN=" ".env" >nul 2>nul
if not errorlevel 1 (
  echo .env dosyasinda zaten bir HF_TOKEN satiri var.
  echo Degistirmek icin .env dosyasini Not Defteri ile acip o satiri duzelt.
  goto :son
)
echo Anahtarini kopyala (hf_ ile baslar), bu pencereye sag tikla (yapistirir) ve Enter'a bas:
set "T="
set /p "T=> "
if not defined T (
  echo Bir sey yazilmadi; islem iptal.
  goto :son
)
if /i not "%T:~0,3%"=="hf_" (
  echo UYARI: Anahtar hf_ ile baslamiyor; yine de yazilmadi. Dogru anahtari kopyalayip tekrar dene.
  goto :son
)
echo.>> ".env"
>> ".env" echo HF_TOKEN=%T%
echo.
echo Tamam: anahtar .env dosyasina eklendi. Claude'a "eklendi" yaz.
:son
echo.
pause
