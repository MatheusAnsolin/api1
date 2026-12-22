#!/bin/sh
# Entrada do container da API: aplica migrations, opcionalmente roda o seed e sobe a aplicação.
set -e
npx prisma migrate deploy
if [ "$SEED_ON_START" = "true" ]; then
  npx prisma db seed
fi
exec node dist/main.js
