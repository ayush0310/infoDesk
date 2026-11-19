/**
 * Create a blank hospital with the default journey, ready to fill in from the admin app.
 *
 *   npm run hospital:new -- --slug district-hospital-x --name "District Hospital X" \
 *     --admin-email admin@example.org --admin-password "a-long-password"
 *
 * Then deploy with HOSPITAL_SLUG=district-hospital-x and add rooms, floor plans, doctors etc. in
 * the admin. See README → "Adding a new hospital".
 */
import { parseArgs } from 'node:util';
import { hi } from '@infodesk/shared';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { HOSPITAL } from './data/hospital.js';
import { createDefaultFlows, ensureAdminUser } from './seed.js';

const { values } = parseArgs({
  options: {
    slug: { type: 'string' },
    name: { type: 'string' },
    'emergency-number': { type: 'string', default: '108' },
    'admin-email': { type: 'string' },
    'admin-password': { type: 'string' },
  },
});

const slug = values.slug ?? '';
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || !values.name) {
  logger.error(
    'Usage: npm run hospital:new -- --slug my-hospital --name "My Hospital" [--admin-email … --admin-password …]',
  );
  process.exit(1);
}

try {
  if (await prisma.hospital.findUnique({ where: { slug } })) {
    throw new Error(`A hospital with slug "${slug}" already exists`);
  }
  await prisma.$transaction(
    async (tx) => {
      const hospital = await tx.hospital.create({
        data: {
          slug,
          name: hi(values.name!),
          emergencyNumber: values['emergency-number']!,
          contactNumbers: [],
          address: hi(values.name!),
          enabledModules: HOSPITAL.enabledModules,
          supportedApps: HOSPITAL.supportedApps,
          uiStrings: {},
        },
      });
      const building = await tx.building.create({
        data: { hospitalId: hospital.id, name: hi('Main building') },
      });
      await tx.floor.create({
        data: {
          hospitalId: hospital.id,
          buildingId: building.id,
          level: 0,
          label: hi('Ground floor (G)'),
          shortLabel: 'G',
        },
      });
      await createDefaultFlows(tx, hospital.id, () => null);
    },
    { timeout: 60_000 },
  );
  logger.info(`Created hospital "${values.name}" (${slug}).`);
  if (values['admin-email'] && values['admin-password']) {
    await ensureAdminUser(prisma, values['admin-email'], values['admin-password'], slug);
    logger.info(`Created super admin ${values['admin-email']}.`);
  }
} catch (err) {
  logger.error({ err }, 'Could not create the hospital');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
