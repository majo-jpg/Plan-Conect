@echo off
title PlanConect - Localhost
echo Iniciando PlanConect en http://localhost:8080/ ...
start "" "http://localhost:8080/"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8080
