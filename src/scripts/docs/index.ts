import { buildReference, REFERENCE_FILE, writeReference } from './reference';

import { initI18Next } from 'utility/i18next';

// Writes what the documentation says about commands and settings. Run it after changing their names or descriptions.
await initI18Next();
await Bun.write(REFERENCE_FILE, writeReference(await buildReference()));
console.log(`Wrote ${REFERENCE_FILE}`);
process.exit(0);
