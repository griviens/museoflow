import { HttpException, Injectable } from '@nestjs/common';

@Injectable()
export class AuthThrottleService {
  private readonly attempts = new Map<string, number[]>();
  assertAllowed(key: string) {
    const now = Date.now();
    const recent = (this.attempts.get(key) ?? []).filter((time) => now - time < 15 * 60_000);
    if (recent.length >= 5) throw new HttpException({ code: 'RATE_LIMITED', message: 'Troppe richieste' }, 429);
    recent.push(now);
    if (!this.attempts.has(key) && this.attempts.size >= 10_000) {
      const oldest = this.attempts.keys().next().value as string | undefined;
      if (oldest) this.attempts.delete(oldest);
    }
    this.attempts.set(key, recent);
    if (this.attempts.size > 10_000) for (const [k, times] of this.attempts) if (times.every((t) => now - t >= 15 * 60_000)) this.attempts.delete(k);
  }
  clear(key: string) { this.attempts.delete(key); }
}
