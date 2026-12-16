import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Post, Req, Res, UseGuards, UnauthorizedException } from '@nestjs/common';
import { ApiCookieAuth, ApiCreatedResponse, ApiOperation, ApiResponse, ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { createHash } from 'node:crypto';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto, ErrorResponseDto, UserProfileDto } from './dto/auth-response.dto';
import { UsersService } from '../users/users.service';
import { AuthThrottleService } from '../common/auth-throttle.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { CurrentUser } from '../common/auth.decorators';
import type { AuthenticatedUser } from '../common/auth.types';

const COOKIE = 'mf_refresh';
function refreshCookie(res: Response, token: string, secure: boolean) { res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/api/v1/auth', maxAge: 7 * 24 * 60 * 60 * 1000 }); }
function clearRefreshCookie(res: Response, secure: boolean) { res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure, path: '/api/v1/auth' }); }
function readCookie(req: Request) { const pair = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`)); return pair?.slice(COOKIE.length + 1); }
const attemptKey = (action: string, email: string) => `${action}:${createHash('sha256').update(email.trim().toLowerCase()).digest('hex')}`;

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly users: UsersService, private readonly throttle: AuthThrottleService) {}

  @Post('register')
  @ApiOperation({ operationId: 'api027_registrazione_visitatore', summary: 'API-027 · Registrazione visitatore', description: 'Registra un nuovo utente con ruolo VISITOR; non effettua login automatico.', security: [] })
  @ApiCreatedResponse({ description: 'Operazione completata.', type: UserProfileDto })
  @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 409, type: ErrorResponseDto }) @ApiResponse({ status: 429, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  async register(@Body() body: RegisterDto) {
    const key = attemptKey('register', body.email); this.throttle.assertAllowed(key);
    const profile = await this.users.register(body); this.throttle.clear(key); return profile;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: 'api007_accesso', summary: 'API-007 · Accesso', description: 'Verifica le credenziali e restituisce un access JWT nel body; imposta il refresh token opaco nel cookie mf_refresh (HttpOnly).', security: [] })
  @ApiResponse({ status: 200, type: AuthResponseDto, headers: { 'Set-Cookie': { description: 'Cookie mf_refresh HttpOnly, SameSite=Lax, Path=/api/v1/auth e Secure in HTTPS.', schema: { type: 'string' } } } })
  @ApiResponse({ status: 400, type: ErrorResponseDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 429, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  async login(@Body() body: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const key = attemptKey('login', body.email); this.throttle.assertAllowed(key);
    const result = await this.auth.login(body.email, body.password);
    this.throttle.clear(key); refreshCookie(res, result.refreshToken, this.auth.isSecureRequest(req.header('x-forwarded-proto')));
    return result.response;
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('refreshCookie')
  @ApiOperation({ operationId: 'api008_rinnovo_jwt', summary: 'API-008 · Rinnovo access JWT', description: 'Valida il refresh token opaco contro la sessione registrata, ruota il token e restituisce un nuovo access JWT. Verifica Origin sulle richieste cookie.' })
  @ApiResponse({ status: 200, type: AuthResponseDto, headers: { 'Set-Cookie': { description: 'Cookie mf_refresh ruotato, HttpOnly, SameSite=Lax, Path=/api/v1/auth e Secure in HTTPS.', schema: { type: 'string' } } } })
  @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  async refresh(@Req() req: Request, @Headers('origin') origin: string | undefined, @Res({ passthrough: true }) res: Response) {
    this.auth.assertOrigin(origin);
    const raw = readCookie(req);
    if (!raw) throw new UnauthorizedException();
    try {
      const result = await this.auth.refresh(raw);
      refreshCookie(res, result.refreshToken, this.auth.isSecureRequest(req.header('x-forwarded-proto')));
      return result.response;
    } catch (error) { clearRefreshCookie(res, this.auth.isSecureRequest(req.header('x-forwarded-proto'))); throw error; }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth('refreshCookie')
  @ApiOperation({ operationId: 'api009_logout', summary: 'API-009 · Logout', description: 'Revoca la sessione associata al refresh token opaco, cancella il cookie mf_refresh e non restituisce body.' })
  @ApiResponse({ status: 204, description: 'Operazione completata; nessun body.', headers: { 'Set-Cookie': { schema: { type: 'string' } } } })
  @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  async logout(@Req() req: Request, @Headers('origin') origin: string | undefined, @Res({ passthrough: true }) res: Response) {
    this.auth.assertOrigin(origin);
    const secure = this.auth.isSecureRequest(req.header('x-forwarded-proto'));
    try { const raw = readCookie(req); if (!raw) throw new UnauthorizedException(); await this.auth.logout(raw); }
    finally { clearRefreshCookie(res, secure); }
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({ operationId: 'api010_profilo_autenticato', summary: 'API-010 · Profilo autenticato', description: 'Ritorna il profilo e il ruolo correnti, con stato dell’account verificato lato server.' })
  @ApiResponse({ status: 200, type: UserProfileDto }) @ApiResponse({ status: 401, type: ErrorResponseDto }) @ApiResponse({ status: 403, type: ErrorResponseDto }) @ApiResponse({ status: 500, type: ErrorResponseDto })
  me(@CurrentUser() user: AuthenticatedUser) { return this.auth.profile(user.id); }
}
