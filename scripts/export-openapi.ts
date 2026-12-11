import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const jestPath = resolve(
  process.cwd(),
  'node_modules',
  'jest',
  'bin',
  'jest.js',
);
const result = spawnSync(
  process.execPath,
  [
    jestPath,
    '--config',
    './test/jest-e2e.json',
    'app.e2e-spec.ts',
    '--testNamePattern=Swagger',
    '--runInBand',
  ],
  {
    env: { ...process.env, EXPORT_OPENAPI: 'true' },
    stdio: 'inherit',
  },
);

if (result.error) {
  throw result.error;
}

process.exitCode = result.status ?? 1;
