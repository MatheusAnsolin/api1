import { execSync } from 'node:child_process';
import { config } from 'dotenv';

/** Aplica as migrations no banco de teste antes da suíte e2e. */
export default function setup(): void {
  config({ path: '.env.test', override: false, quiet: true });
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
}
