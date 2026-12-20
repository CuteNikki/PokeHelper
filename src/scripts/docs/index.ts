import { buildReference, CATALOG_FILE, referenceFile, writeCatalog, writeReference } from './reference';

import { initI18Next, supportedLanguages } from 'utility/i18next';

// Writes what the documentation says about commands and settings, and the list of what the bot can do for the dashboard. Run it after
// changing their names, descriptions or order.
await initI18Next();
for (const language of supportedLanguages) {
  await Bun.write(referenceFile(language), writeReference(await buildReference(language)));
  console.log(`Wrote ${referenceFile(language)}`);
}
await Bun.write(CATALOG_FILE, writeCatalog());
console.log(`Wrote ${CATALOG_FILE}`);
process.exit(0);
