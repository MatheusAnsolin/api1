import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UsuarioDto } from './auth.dto.js';

// Hash fixo para comparar quando o e-mail não existe: o tempo de resposta não revela
// quais e-mails estão cadastrados.
const HASH_FALSO =
  '$argon2id$v=19$m=65536,t=3,p=4$c2FsdHNhbHRzYWx0c2FsdA$jnAVXo2Q8zoXmZfRj8mXR3fKCcbZ+bZp7a3OPtL1F7Y';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(
    email: string,
    senha: string,
  ): Promise<{ token: string; usuario: UsuarioDto }> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    const ok = await argon2
      .verify(usuario?.senhaHash ?? HASH_FALSO, senha)
      .catch(() => false);
    if (!usuario || !ok)
      throw new UnauthorizedException('E-mail ou senha inválidos');

    const token = await this.jwt.signAsync({
      sub: usuario.id,
      email: usuario.email,
    });
    return { token, usuario: { email: usuario.email, nome: usuario.nome } };
  }

  async usuario(id: number): Promise<UsuarioDto> {
    const u = await this.prisma.usuario.findUnique({ where: { id } });
    if (!u) throw new UnauthorizedException('Faça login para continuar');
    return { email: u.email, nome: u.nome };
  }
}
