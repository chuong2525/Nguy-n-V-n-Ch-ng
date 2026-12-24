@echo off
chcp 65001 >nul
title Quan tri Portfolio - Nguyen Van Chuong
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% equ 0 (
  node server-local.js
  if %errorlevel% neq 0 pause
) else (
  echo Khong tim thay Node.js, dang mo truc tiep admin.html tren trinh duyet...
  start "" "admin.html"
  pause
)
