import { BadRequestException, Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';

/** MF1.<booking UUID>.<HMAC-SHA256 base64url>; contiene solo un riferimento opaco. */
@Injectable()
export class QrTokenService {
  private key() {
    const configured = process.env.QR_HMAC_SECRET;
    if (configured && configured.length < 32) throw new Error('QR_HMAC_SECRET deve contenere almeno 32 caratteri');
    if (configured) return configured;
    const root = process.env.JWT_ACCESS_SECRET;
    if (!root || root.length < 32) throw new Error('Chiave QR non configurata');
    return createHmac('sha256', root).update('MuseoFlow QR HMAC key v1').digest();
  }
  issue(bookingId: string) {
    const prefix = `MF1.${bookingId}`;
    const signature = createHmac('sha256', this.key()).update(prefix).digest('base64url');
    return `${prefix}.${signature}`;
  }
  verify(payload: string) {
    const match = /^MF1\.([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/i.exec(payload);
    if (!match) throw new BadRequestException('QR non valido');
    const expected = Buffer.from(this.issue(match[1]).split('.')[2], 'base64url');
    const actual = Buffer.from(match[2], 'base64url');
    if (actual.length !== expected.length || actual.toString('base64url') !== match[2] || !timingSafeEqual(actual, expected)) throw new BadRequestException('Firma QR non valida');
    return match[1];
  }
}
