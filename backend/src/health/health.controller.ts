import { Controller, Get, InternalServerErrorException, Header } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { ErrorResponseDto } from '../auth/dto/auth-response.dto';
import { PrismaService } from '../prisma/prisma.service';
import { HealthStatus } from './health.dto';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('ready')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ operationId: 'api022_healthcheck', summary: 'API-022 · Healthcheck', description: 'Readiness del servizio e della connessione PostgreSQL.', security: [] })
  @ApiResponse({ status: 200, description: 'Operazione completata.', type: HealthStatus })
  @ApiResponse({ status: 500, description: 'Errore imprevisto', type: ErrorResponseDto })
  async ready(): Promise<HealthStatus> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok' };
    } catch {
      throw new InternalServerErrorException({ code: 'INTERNAL_ERROR', message: 'Errore imprevisto', requestId: randomUUID() });
    }
  }
}
