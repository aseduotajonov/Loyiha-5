@echo off
echo Starting PrepNovaPostgres service...
sc start PrepNovaPostgres
echo.
echo If it says RUNNING or already started, the database is ready.
pause