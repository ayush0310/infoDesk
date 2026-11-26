#!/bin/sh
# Apply pending migrations, seed the hospital if it does not exist yet, then start the API.
# Used by the API Docker image and by `npm start` (single-service hosting, see README).
set -e
npx prisma migrate deploy
if [ "${SEED_ON_START:-true}" = "true" ]; then
  node dist/seed/index.js   # restores seed media; data only when the hospital is missing
fi
exec node dist/server.js
