@echo off
set MINIO_ROOT_USER=admin
set MINIO_ROOT_PASSWORD=passwordkuat123
silo.exe server .\data --console-address ":9001"
pause