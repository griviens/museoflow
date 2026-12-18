import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/auth.decorators';
import { ErrorResponseDto } from '../auth/dto/auth-response.dto';
import { SlotsService } from './slots.service';
import { CreateSlotDto } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { AdminSlotsQueryDto, PublicSlotsQueryDto } from './dto/slot-query.dto';
import { SlotAdminDto, SlotAvailabilityDto } from './dto/slot-response.dto';

@ApiTags('Fasce visita')
@Controller()
export class SlotsController {
  constructor(private readonly slots: SlotsService) {}

  @Get('public/visits/:id/slots')
  @ApiOperation({ operationId: 'api003_disponibilit_e_smart_booking', summary: 'API-003 Disponibilità per data e partecipanti', description: 'Elenca le fasce della visita nel proprio periodo, filtrate per posti richiesti e ordinate da Smart Booking.', security: [] })
  @ApiParam({ name: 'id', format: 'uuid' }) @ApiQuery({ name: 'date', required: true, format: 'date' }) @ApiQuery({ name: 'participants', required: true, type: 'integer', minimum: 1 }) @ApiQuery({ name: 'preferredTime', required: false, format: 'time', example: '10:00', description: 'Preferenza oraria locale del museo usata come tie-break.' })
  @ApiOkResponse({ type: SlotAvailabilityDto, isArray: true }) @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  publicAvailability(@Param('id', new ParseUUIDPipe()) id: string, @Query() query: PublicSlotsQueryDto) { return this.slots.publicAvailability(id, query); }

  @Get('admin/slots') @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'OPERATOR') @ApiBearerAuth('bearerAuth')
  @ApiOperation({ operationId: 'api014_fasce_backoffice', summary: 'API-014 Elenco fasce backoffice', description: 'Elenca in sola consultazione le fasce e i posti già prenotati nel periodo richiesto. OPERATOR e ADMIN possono leggere i dati; la modifica resta riservata ad ADMIN.' })
  @ApiQuery({ name: 'from', required: true, format: 'date' }) @ApiQuery({ name: 'to', required: true, format: 'date' }) @ApiQuery({ name: 'visitTypeId', required: false, format: 'uuid', description: 'Limita le fasce alla visita selezionata.' })
  @ApiOkResponse({ type: SlotAdminDto, isArray: true }) @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  adminList(@Query() query: AdminSlotsQueryDto) { return this.slots.listAdmin(query); }

  @Post('admin/slots') @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @ApiBearerAuth('bearerAuth')
  @ApiOperation({ operationId: 'api015_crea_fascia', summary: 'API-015 Crea fascia', description: 'Crea una fascia nel periodo della visita; endsAt è calcolato dalla durata prevista.' })
  @ApiResponse({ status: 201, type: SlotAdminDto }) @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  create(@Body() dto: CreateSlotDto) { return this.slots.create(dto); }

  @Patch('admin/slots/:id') @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @ApiBearerAuth('bearerAuth')
  @ApiOperation({ operationId: 'api016_aggiorna_fascia', summary: 'API-016 Aggiorna fascia' })
  @ApiParam({ name: 'id', format: 'uuid' }) @ApiOkResponse({ type: SlotAdminDto }) @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateSlotDto) { return this.slots.update(id, dto); }
}
