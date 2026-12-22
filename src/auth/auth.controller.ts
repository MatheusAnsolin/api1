import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiNoContentResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Env } from '../config/env.js';
import { LoginDto, UsuarioDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import {
  COOKIE_SESSAO,
  DURACAO_SESSAO_S,
  Publica,
  type RequisicaoComSessao,
} from './sessao.js';

interface RespostaComCookie {
  cookie(nome: string, valor: string, opcoes: Record<string, unknown>): void;
  clearCookie(nome: string, opcoes: Record<string, unknown>): void;
}

@ApiTags('loja (admin)')
@ApiUnauthorizedResponse({ description: 'Sem sessão ou credenciais inválidas' })
@Controller('admin')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private opcoesCookie() {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      path: '/',
    };
  }

  /** Login da loja (RN-40). Limite: 5 tentativas por minuto por IP. */
  @Publica()
  @UseGuards(ThrottlerGuard)
  @ApiTooManyRequestsResponse({
    description: 'Muitas tentativas; aguarde um minuto',
  })
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: RespostaComCookie,
  ): Promise<UsuarioDto> {
    const { token, usuario } = await this.auth.login(dto.email, dto.senha);
    res.cookie(COOKIE_SESSAO, token, {
      ...this.opcoesCookie(),
      maxAge: DURACAO_SESSAO_S * 1000,
    });
    return usuario;
  }

  @Publica()
  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  logout(@Res({ passthrough: true }) res: RespostaComCookie): void {
    res.clearCookie(COOKIE_SESSAO, this.opcoesCookie());
  }

  /** Usuário da sessão atual (o painel usa para saber se está logado). */
  @Get('me')
  me(@Req() req: RequisicaoComSessao): Promise<UsuarioDto> {
    return this.auth.usuario(req.usuario!.id);
  }
}
