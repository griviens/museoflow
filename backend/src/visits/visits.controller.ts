import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/auth.decorators';
import { ErrorResponseDto } from '../auth/dto/auth-response.dto';
import { VisitsService } from './visits.service';
import { UpsertVisitDto } from './dto/upsert-visit.dto';
import { UpdateVisitDto } from './dto/update-visit.dto';
import { VisitAdminDto, VisitListResponseDto, VisitPublicDto } from './dto/visit-response.dto';

@ApiTags('Catalogo visite')
@Controller()
export class VisitsController {
  constructor(private readonly visits: VisitsService) {}

  @Get('public/visits')
  @ApiOperation({ operationId: 'api001_catalogo_pubblicato', summary: 'API-001 Catalogo visite pubblicate', description: 'Elenca le visite pubblicate con periodo di disponibilità e durata.', security: [] })
  @ApiOkResponse({ type: VisitListResponseDto }) @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  publicList() { return this.visits.listPublic().then((items) => ({ items })); }

  @Get('public/visits/:id')
  @ApiOperation({ operationId: 'api002_dettaglio_visita', summary: 'API-002 Dettaglio visita pubblicata', description: 'Restituisce dati e periodo di disponibilità della visita pubblicata.', security: [] })
  @ApiParam({ name: 'id', format: 'uuid' }) @ApiOkResponse({ type: VisitPublicDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  publicDetail(@Param('id', new ParseUUIDPipe()) id: string) { return this.visits.getPublic(id); }

  @Get('admin/visits') @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'OPERATOR') @ApiBearerAuth('bearerAuth')
  @ApiOperation({ operationId: 'api011_visite_backoffice', summary: 'API-011 Consultazione visite backoffice', description: 'Elenca tutte le visite per OPERATOR e ADMIN in sola consultazione; le modifiche sono riservate ad ADMIN.' })
  @ApiOkResponse({ type: VisitAdminDto, isArray: true }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  adminList() { return this.visits.listAdmin(); }

  @Post('admin/visits') @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @ApiBearerAuth('bearerAuth')
  @ApiOperation({ operationId: 'api012_crea_visita', summary: 'API-012 Crea visita', description: 'Crea una visita DRAFT con periodo di disponibilità esplicito.' })
  @ApiResponse({ status: 201, type: VisitAdminDto }) @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  create(@Body() dto: UpsertVisitDto) { return this.visits.create(dto); }

  @Patch('admin/visits/:id') @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @ApiBearerAuth('bearerAuth')
  @ApiOperation({ operationId: 'api013_aggiorna_visita_e_stato', summary: 'API-013 Aggiorna visita e stato', description: 'Modifica i dati e il periodo della visita; il nuovo periodo deve includere integralmente le fasce già configurate.' })
  @ApiParam({ name: 'id', format: 'uuid' }) @ApiOkResponse({ type: VisitAdminDto }) @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateVisitDto) { return this.visits.update(id, dto); }
}
