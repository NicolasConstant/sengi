import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));
const version = packageJson.version;

if (!version) {
    console.error('set-env-version: no version found in package.json');
    process.exit(1);
}

const environmentFiles = [
    join(rootDir, 'src', 'environments', 'environment.ts'),
    join(rootDir, 'src', 'environments', 'environment.prod.ts'),
];

for (const file of environmentFiles) {
    const content = readFileSync(file, 'utf8');
    const updated = content.replace(/VERSION:\s*'[^']*'/, `VERSION: '${version}'`);

    if (!updated.includes(`VERSION: '${version}'`)) {
        console.error(`set-env-version: could not update VERSION in ${file}`);
        process.exit(1);
    }

    writeFileSync(file, updated, 'utf8');
}

console.log(`set-env-version: environment VERSION set to ${version}`);
