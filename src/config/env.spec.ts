import { validateEnv } from './env.js';

describe('validateEnv', () => {
  it('aplica padrões quando só DATABASE_URL é informada', () => {
    const env = validateEnv({ DATABASE_URL: 'postgresql://x' });
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
    });
  });

  it('falha listando as variáveis faltantes', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL é obrigatória/);
  });

  it('rejeita PORT inválida', () => {
    expect(() => validateEnv({ DATABASE_URL: 'x', PORT: 'abc' })).toThrow(
      /PORT/,
    );
  });
});
