// Adds the sample parameters from the brief and skips any that already exist.
// On the emulators, it also creates a demo admin account.
import { createParameterInputSchema } from '@codeway/shared';
import { AppError, getFirebase } from '@codeway/server';
import { ensureAdmin } from '../admins.ts';
import { createParameterRepository } from '../parameters/parameter.repository.ts';

const DEMO_ADMIN = { email: 'admin@example.com', password: 'admin123' };

const SAMPLE_PARAMETERS = [
  ['freeUsageLimit', 'number', 5, 'Free uses before the paywall'],
  ['supportEmail', 'string', 'support@codeway.co', 'Support contact address'],
  ['privacyPage', 'string', 'https://codeway.com/privacy_en.html', 'Privacy policy page'],
  ['minimumVersion', 'string', '1.0', 'Minimum required version of the app'],
  ['latestVersion', 'string', '2.1', 'Latest version of the app', { TR: '2.2' }],
  ['compressionQuality', 'number', 0.7, 'Image compression quality (0 to 1)'],
  ['btnText', 'string', 'Try now!', 'Paywall button text'],
  [
    'paywallStructure',
    'json',
    '{"products":["plantapp_weekly","plantapp_yearly"],"layoutType":"custom_layout","is_ft_active":true}',
    'Paywall products and layout',
  ],
  [
    'placeholderText',
    'string',
    'Show me the diseased parts.',
    'Placeholder of the main text input',
  ],
].map(([key, type, value, description, countryValues]) =>
  createParameterInputSchema.parse({ key, type, value, description, countryValues }),
);

const { auth, db } = getFirebase();
const parameters = createParameterRepository(db);

for (const parameter of SAMPLE_PARAMETERS) {
  try {
    await parameters.create(parameter);
    console.log(`Added ${parameter.key}`);
  } catch (error) {
    if (!(error instanceof AppError && error.code === 'CONFLICT')) throw error;
    console.log(`Kept the existing ${parameter.key}`);
  }
}

if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  await ensureAdmin(auth, DEMO_ADMIN.email, DEMO_ADMIN.password);
  console.log(`Demo admin: ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}`);
}

await db.terminate();
