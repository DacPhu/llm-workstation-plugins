// Makes the index again from the plugins: npm run index.

import { fileURLToPath } from 'node:url';
import { CATALOG, writeCatalog } from './lib/catalog.mjs';

try {
  writeCatalog(fileURLToPath(new URL('..', import.meta.url)));
  console.log(`${CATALOG} is in step with plugins/.`);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
