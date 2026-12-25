import { fileURLToPath } from 'node:url';

// Bun loads the actual ESM browser graph without temporary copies or aliases.
process.env.NEXUS_TEST_BROWSER_MODULES = fileURLToPath(new URL('../public/', import.meta.url));
