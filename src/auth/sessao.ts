import { SetMetadata } from '@nestjs/common';

export const COOKIE_SESSAO = 'rei_sessao';
export const DURACAO_SESSAO_S = 12 * 60 * 60; // um turno longo da loja

/** Usuário da loja autenticado, anexado à requisição pelo AdminGuard. */
export interface UsuarioSessao {
  id: number;
  email: string;
}

export interface RequisicaoComSessao {
  path: string;
  headers: Record<string, string | string[] | undefined>;
  usuario?: UsuarioSessao;
}

/** Marca uma rota de `/admin/*` como acessível sem sessão (só o login). */
export const ROTA_PUBLICA = 'rotaPublica';
export const Publica = () => SetMetadata(ROTA_PUBLICA, true);

/** Lê um cookie do cabeçalho `Cookie` (evita a dependência do cookie-parser). */
export function lerCookie(
  cabecalho: string | string[] | undefined,
  nome: string,
): string | null {
  const texto = Array.isArray(cabecalho)
    ? cabecalho.join('; ')
    : (cabecalho ?? '');
  for (const parte of texto.split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nome) {
      try {
        return decodeURIComponent(parte.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}
