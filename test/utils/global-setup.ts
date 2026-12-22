import { execSync } from 'node:child_process';
import { config } from 'dotenv';
import pg from 'pg';

/**
 * Antes da suíte e2e: deixa o banco de TESTE num estado conhecido
 * (migrations + tabelas vazias + seed). Recusa rodar em qualquer banco cujo nome não termine em `_test`.
 */
export default async function setup(): Promise<void> {
  config({ path: '.env.test', override: false, quiet: true });
  const url = process.env.DATABASE_URL ?? '';
  const nomeBanco = new URL(url).pathname.slice(1);
  if (!nomeBanco.endsWith('_test')) {
    throw new Error(
      `e2e: recusando limpar o banco "${nomeBanco}" (precisa terminar em _test)`,
    );
  }

  const env = { ...process.env, PRISMA_HIDE_UPDATE_MESSAGE: '1' };
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env });

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    if (rows.length > 0) {
      const tabelas = rows.map((r) => `"${r.tablename}"`).join(', ');
      await client.query(`TRUNCATE ${tabelas} RESTART IDENTITY CASCADE`);
    }
  } finally {
    await client.end();
  }

  execSync('npx prisma db seed', { stdio: 'inherit', env });
}
