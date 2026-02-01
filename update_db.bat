@echo off
echo Aggiornamento del database in corso...
call npx prisma db push --accept-data-loss
echo.
echo Seeding del database (Debug)...
call node prisma/seed.js > seed_output.txt 2>&1
echo.
echo Operazione completata. 
echo Controlla il file "seed_output.txt" se ci sono errori.
type seed_output.txt
pause
