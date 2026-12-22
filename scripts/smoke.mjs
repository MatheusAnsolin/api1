// Smoke test de um ambiente publicado: npm run smoke -- https://host-da-api
// Sai com código 1 se qualquer checagem falhar.
const base = (process.argv[2] ?? process.env.SMOKE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const checks = [
  ['liveness', '/health', (b) => b.status === 'ok'],
  ['banco', '/health/ready', (b) => b.db === 'ok'],
];

let failed = false;
for (const [name, path, ok] of checks) {
  try {
    const res = await fetch(base + path, { signal: AbortSignal.timeout(10_000) });
    const body = await res.json().catch(() => ({}));
    const pass = res.ok && ok(body);
    console.log(`${pass ? 'OK  ' : 'FAIL'} ${name} ${res.status} ${base + path}`);
    failed ||= !pass;
  } catch (err) {
    console.log(`FAIL ${name} ${base + path}: ${err.message}`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
