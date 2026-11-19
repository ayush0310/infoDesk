/**
 * Seed Sadar Hospital, Ramgarh (rooms, departments, facilities, default journey + modules).
 *
 *   npm run db:seed                        # create the hospital if it doesn't exist
 *   npm run db:seed -- --reset             # delete and recreate it (destroys admin edits!)
 *   npm run db:seed -- --sample-doctors    # also add placeholder doctors (dev/test only)
 */
import { prisma } from '../db.js';
import { env } from '../env.js';
import { logger } from '../logger.js';
import { storage } from '../storage/index.js';
import { ensureAdminUser, seedHospital } from './seed.js';

const reset = process.argv.includes('--reset');
const sampleDoctors = process.argv.includes('--sample-doctors');

if (sampleDoctors && env.NODE_ENV === 'production') {
  logger.error('--sample-doctors is not allowed when NODE_ENV=production.');
  process.exit(1);
}

try {
  const result = await seedHospital(prisma, { reset, sampleDoctors, storage });
  logger.info(
    result === 'created'
      ? `Seeded hospital${reset ? ' (reset)' : ''}${sampleDoctors ? ' with sample doctors' : ''}.`
      : 'Hospital already exists — skipped. Use --reset to recreate it.',
  );
  if (env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD) {
    const created = await ensureAdminUser(prisma, env.SEED_ADMIN_EMAIL, env.SEED_ADMIN_PASSWORD);
    logger.info(
      created ? `Created super admin ${env.SEED_ADMIN_EMAIL}.` : 'Super admin already exists.',
    );
  } else {
    logger.warn('SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set: no admin user created.');
  }
} catch (err) {
  logger.error({ err }, 'Seeding failed');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
