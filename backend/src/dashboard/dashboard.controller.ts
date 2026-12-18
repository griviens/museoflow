import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ErrorResponseDto } from '../auth/dto/auth-response.dto';
import { Roles } from '../common/auth.decorators';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { DashboardQueryDto } from './dto/dashboard-query.dto';
import { DashboardResponseDto } from './dto/dashboard-response.dto';
import { DashboardService } from './dashboard.service';

@ApiTags('Admin') @ApiBearerAuth('bearerAuth') @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @Controller('admin/dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  @ApiOperation({ operationId: 'api021_dashboard', summary: 'API-021 · Dashboard' })
  @ApiQuery({ name: 'from', required: true, type: String, format: 'date' }) @ApiQuery({ name: 'to', required: true, type: String, format: 'date' }) @ApiQuery({ name: 'visitTypeId', required: false, type: String, format: 'uuid' })
  @ApiOkResponse({ type: DashboardResponseDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  get(@Query() query: DashboardQueryDto) { return this.dashboard.get(query); }
}
