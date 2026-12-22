import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service.js';
import { HealthDto, ReadinessDto } from './health.dto.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Liveness: NÃO toca no banco, para o monitor de uptime não manter o banco acordado. */
  @Get()
  live(): HealthDto {
    return { status: 'ok' };
  }

  /** Readiness: confirma que o banco responde. */
  @Get('ready')
  async ready(): Promise<ReadinessDto> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'ok' };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        db: 'indisponível',
      });
    }
  }
}
