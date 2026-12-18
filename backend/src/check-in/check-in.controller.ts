import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiCreatedResponse, ApiExtraModels, ApiOkResponse, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/auth.decorators';
import type { AuthenticatedUser } from '../common/auth.types';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { ErrorResponseDto } from '../auth/dto/auth-response.dto';
import { BookingDetailDto, PagedBookingsDto } from '../bookings/dto/booking-response.dto';
import { AdminBookingQueryDto } from './dto/admin-booking-query.dto';
import { CheckInDto } from './dto/check-in.dto';
import { QrResolveDto } from './dto/qr-resolve.dto';
import { CheckInService } from './check-in.service';
import { QrResolutionDto } from './dto/qr-resolution.dto';
import { CheckInResponseDto } from './dto/check-in-response.dto';
import { CheckInByQrDto, CheckInByIdDto } from './dto/check-in.dto';

@ApiTags('Operations') @ApiBearerAuth('bearerAuth') @UseGuards(JwtAuthGuard, RolesGuard) @Roles('OPERATOR', 'ADMIN') @Controller('admin')
export class CheckInController {
  constructor(private readonly service: CheckInService) {}
  @Get('bookings') @Roles('ADMIN', 'OPERATOR') @ApiOperation({ operationId: 'api017_ricerca_prenotazioni', summary: 'API-017 · Ricerca prenotazioni', description: 'Ricerca per codice di riferimento disponibile a OPERATOR e ADMIN per la verifica manuale degli ingressi.' }) @ApiOkResponse({ type: PagedBookingsDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  search(@Query() query: AdminBookingQueryDto) { return this.service.search(query); }
  @Post('bookings/:id/cancel') @Roles('ADMIN', 'OPERATOR') @HttpCode(HttpStatus.OK) @ApiOperation({ operationId: 'api018_annullamento_operativo', summary: 'API-018 · Annullamento operativo', description: 'Annulla una prenotazione confermata per OPERATOR e ADMIN, conservandone lo storico.' }) @ApiParam({ name: 'id', format: 'uuid' }) @ApiOkResponse({ type: BookingDetailDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  cancel(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) { return this.service.cancel(id, user.id); }
  @Post('qr/resolve') @HttpCode(HttpStatus.OK) @ApiOperation({ operationId: 'api019_verifica_qr', summary: 'API-019 · Verifica QR', description: 'Verifica QR disponibile a OPERATOR e ADMIN.' }) @ApiOkResponse({ type: QrResolutionDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  resolve(@Body() dto: QrResolveDto) { return this.service.resolve(dto); }
  @Post('check-ins') @ApiExtraModels(CheckInByQrDto, CheckInByIdDto) @ApiBody({ schema: { $ref: '#/components/schemas/CheckInRequest' } }) @ApiOperation({ operationId: 'api020_registra_ingresso', summary: 'API-020 · Registra ingresso', description: 'OPERATOR e ADMIN possono registrare un ingresso tramite QR o selezionando manualmente una prenotazione confermata. L’annullamento operativo resta riservato ad ADMIN.' }) @ApiCreatedResponse({ type: CheckInResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  checkIn(@Body() dto: CheckInDto, @CurrentUser() user: AuthenticatedUser) { return this.service.checkIn(dto, user.id); }
}
