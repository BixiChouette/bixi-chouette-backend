import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(process.cwd(), '.env.test.local'), quiet: true });
config({ path: resolve(process.cwd(), '.env'), quiet: true });
