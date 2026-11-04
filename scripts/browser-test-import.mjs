import { registerHooks } from 'node:module';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Existing browser tests instrument data-URL modules. Resolve newly shared
// dependencies as real ESM so the graph is cached once, without nested base64 copies.
const publicDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const inherited = process.env.NEXUS_TEST_BROWSER_MODULES;
const directory = inherited || mkdtempSync(join(tmpdir(), 'nexus-browser-tests-'));
if (!inherited) {
  writeFileSync(join(directory,'package.json'), '{"type":"module"}\n');
  for (const name of readdirSync(publicDirectory)) if (name.endsWith('.js')) writeFileSync(join(directory,name),readFileSync(join(publicDirectory,name)));
  process.env.NEXUS_TEST_BROWSER_MODULES = directory;
  process.on('exit', () => rmSync(directory,{recursive:true,force:true}));
}
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith('data:') && /^\.\/[a-z0-9-]+\.js$/i.test(specifier)) return nextResolve(pathToFileURL(join(directory,specifier.slice(2))).href, context);
    return nextResolve(specifier, context);
  },
});
