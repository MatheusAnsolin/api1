/**
 * Validação das variáveis de ambiente na subida da aplicação.
 * Falha cedo e com mensagem clara se faltar algo (ver .env.example).
 */
export interface Env {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  DATABASE_URL: string;
  CORS_ORIGIN: string;
  LOG_LEVEL: string;
  /** Segredo do JWT da sessão da loja (CA-30). Obrigatório e ≥ 32 caracteres em produção. */
  JWT_SECRET: string;
}

export function validateEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = [];
  const str = (key: string, fallback?: string): string => {
    const value = raw[key];
    if (typeof value === 'string' && value.length > 0) return value;
    if (fallback !== undefined) return fallback;
    errors.push(`${key} é obrigatória`);
    return '';
  };

  const nodeEnv = str('NODE_ENV', 'development');
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    errors.push(`NODE_ENV inválida: ${nodeEnv}`);
  }
  const port = Number(str('PORT', '3000'));
  if (!Number.isInteger(port) || port <= 0)
    errors.push('PORT deve ser um inteiro positivo');

  const env: Env = {
    NODE_ENV: nodeEnv as Env['NODE_ENV'],
    PORT: port,
    DATABASE_URL: str('DATABASE_URL'),
    CORS_ORIGIN: str('CORS_ORIGIN', 'http://localhost:5173'),
    LOG_LEVEL: str('LOG_LEVEL', nodeEnv === 'test' ? 'silent' : 'info'),
    JWT_SECRET: str(
      'JWT_SECRET',
      nodeEnv === 'production'
        ? undefined
        : 'dev-somente-local-nao-usar-em-producao-0000',
    ),
  };
  if (
    nodeEnv === 'production' &&
    env.JWT_SECRET &&
    env.JWT_SECRET.length < 32
  ) {
    errors.push('JWT_SECRET deve ter pelo menos 32 caracteres');
  }

  if (errors.length > 0) {
    throw new Error(`Configuração inválida:\n- ${errors.join('\n- ')}`);
  }
  return env;
}
