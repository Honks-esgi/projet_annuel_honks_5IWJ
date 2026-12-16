import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class UmamiService {
  private readonly logger = new Logger(UmamiService.name);
  private readonly sendUrl: string | null;
  private readonly websiteId: string | null;
  private readonly hostname: string;

  constructor(private readonly config: ConfigService) {
    const baseUrl = this.config.get<string>('UMAMI_URL')?.trim();
    this.websiteId =
      this.config.get<string>('UMAMI_WEBSITE_ID')?.trim() || null;
    this.sendUrl = baseUrl ? `${baseUrl.replace(/\/$/, '')}/api/send` : null;
    this.hostname =
      this.config.get<string>('UMAMI_HOSTNAME')?.trim() || 'api.honks.fr';
  }

  async trackEvent(
    name: string,
    url: string,
    data?: Record<string, string | number | boolean>,
  ): Promise<boolean> {
    if (!this.sendUrl || !this.websiteId) return false;

    try {
      const res = await fetch(this.sendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'honks-api/1.0',
        },
        body: JSON.stringify({
          type: 'event',
          payload: {
            website: this.websiteId,
            hostname: this.hostname,
            url: url.startsWith('/') ? url : `/${url}`,
            name,
            data,
          },
        }),
        signal: AbortSignal.timeout(3000),
      });
      return res.ok;
    } catch (err) {
      this.logger.warn(
        `Umami event failed (${name}): ${err instanceof Error ? err.message : 'unknown'}`,
      );
      return false;
    }
  }
}
