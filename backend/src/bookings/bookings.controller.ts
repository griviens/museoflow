import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/auth.decorators';
import type { AuthenticatedUser } from '../common/auth.types';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { ErrorResponseDto } from '../auth/dto/auth-response.dto';
import { BookingListQueryDto } from './dto/booking-query.dto';
import { BookingDetailDto, PagedBookingsDto } from './dto/booking-response.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingsService } from './bookings.service';
import { BookingQrDto } from './dto/booking-qr.dto';

@ApiTags('Visitor')
@ApiBearerAuth('bearerAuth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('VISITOR')
@Controller('me/bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @ApiOperation({ operationId: 'api004_crea_prenotazione', summary: 'API-004 · Crea prenotazione' })
  @ApiCreatedResponse({ type: BookingDetailDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBookingDto) { return this.bookings.create(user.id, dto); }

  @Get()
  @ApiOperation({ operationId: 'api023_elenco_e_storico_personale', summary: 'API-023 · Elenco e storico personale' })
  @ApiOkResponse({ type: PagedBookingsDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: BookingListQueryDto) { return this.bookings.list(user.id, query); }

  @Get(':id')
  @ApiOperation({ operationId: 'api024_dettaglio_prenotazione_propria', summary: 'API-024 · Dettaglio prenotazione propria' })
  @ApiParam({ name: 'id', format: 'uuid' }) @ApiOkResponse({ type: BookingDetailDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  detail(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { return this.bookings.get(user.id, id); }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: 'api026_annullamento_personale', summary: 'API-026 · Annullamento personale' })
  @ApiParam({ name: 'id', format: 'uuid' }) @ApiOkResponse({ type: BookingDetailDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { return this.bookings.cancel(user.id, id); }

  @Get(':id/qr')
  @ApiOperation({ operationId: 'api025_recupero_qr', summary: 'API-025 · Recupero QR personale' })
  @ApiParam({ name: 'id', format: 'uuid' }) @ApiOkResponse({ type: BookingQrDto })
  @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 404, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  qr(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) { return this.bookings.getQr(user.id, id); }
}
