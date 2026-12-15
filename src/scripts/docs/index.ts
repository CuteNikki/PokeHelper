import { buildReference, referenceFile, writeReference } from './reference';

import { initI18Next, supportedLanguages } from 'utility/i18next';

// Writes what the documentation says about commands and settings. Run it after changing their names or descriptions.
await initI18Next();
for (const language of supportedLanguages) {
  await Bun.write(referenceFile(language), writeReference(await buildReference(language)));
  console.log(`Wrote ${referenceFile(language)}`);
}
process.exit(0);
