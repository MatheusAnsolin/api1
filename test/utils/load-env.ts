import { config } from 'dotenv';

// Em CI, as variáveis já vêm do workflow; localmente, de .env.test.
config({ path: '.env.test', override: false, quiet: true });
