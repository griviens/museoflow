import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const raw = exception instanceof HttpException ? exception.getResponse() : null;
    const body = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {};
    const code = typeof body.code === 'string' ? body.code : status === 429 ? 'RATE_LIMITED' : status === 401 ? 'UNAUTHENTICATED' : status === 403 ? 'FORBIDDEN' : status === 409 ? 'CONFLICT' : status === 400 ? 'VALIDATION_ERROR' : status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR';
    const message = typeof body.message === 'string' ? body.message : status === 400 ? 'Richiesta o parametri non validi' : status === 401 ? 'Autenticazione assente o non valida' : status === 403 ? 'Operazione non consentita' : status === 409 ? 'Conflitto applicativo o stato non valido' : status === 429 ? 'Troppe richieste' : status === 404 ? 'Risorsa non trovata' : 'Errore imprevisto';
    const requestId = typeof body.requestId === 'string' ? body.requestId : randomUUID();
    res.status(status).json({ code, message, requestId, ...(Array.isArray(body.details) ? { details: body.details } : {}) });
  }
}
