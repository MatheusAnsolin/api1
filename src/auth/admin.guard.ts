import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  COOKIE_SESSAO,
  ROTA_PUBLICA,
  lerCookie,
  type RequisicaoComSessao,
} from './sessao.js';

/**
 * Guard global (CA-30): toda rota sob `/admin` exige sessão válida, inclusive as que forem
 * criadas no futuro. Exceções explícitas com `@Publica()`. Rotas fora de `/admin` passam.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<RequisicaoComSessao>();
    if (!/^\/admin(\/|$)/.test(req.path)) return true;
    const publica = this.reflector.getAllAndOverride<boolean>(ROTA_PUBLICA, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (publica) return true;

    const token = lerCookie(req.headers.cookie, COOKIE_SESSAO);
    if (!token) throw new UnauthorizedException('Faça login para continuar');
    try {
      const payload = await this.jwt.verifyAsync<{
        sub: number;
        email: string;
      }>(token);
      req.usuario = { id: payload.sub, email: payload.email };
      return true;
    } catch {
      throw new UnauthorizedException('Sessão expirada. Faça login novamente');
    }
  }
}
