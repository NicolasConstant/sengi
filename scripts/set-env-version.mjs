import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
const version = packageJson.version;

if (!version) {
    console.error('set-env-version: no version found in package.json');
    process.exit(1);
}

const versionFile = join(rootDir, 'src', 'environments', 'version.ts');
const content = `export const VERSION = '${version}';\n`;
const currentContent = existsSync(versionFile) ? readFileSync(versionFile, 'utf8') : '';

if (currentContent !== content) {
    writeFileSync(versionFile, content, 'utf8');
}

console.log(`set-env-version: environment VERSION set to ${version}`);
