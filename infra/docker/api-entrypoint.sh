#!/bin/sh
# Apply pending migrations, seed the hospital if it doesn't exist yet, then start the API.
set -e
npx prisma migrate deploy
if [ "${SEED_ON_START:-true}" = "true" ]; then
  node dist/seed/index.js   # no-op when the hospital already exists
fi
exec node dist/server.js
