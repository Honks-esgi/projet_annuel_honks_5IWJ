import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class MailService {
  private readonly resend: Resend | null;
  private readonly from: string;
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService) {
    const key = config.get<string>('RESEND_API_KEY');
    this.resend = key ? new Resend(key) : null;
    this.from = config.get<string>('MAIL_FROM', 'HONKS <noreply@honks.fr>');
  }

  async sendOtp(to: string, code: string): Promise<void> {
    if (!this.resend) {
      this.logger.warn(`[DEV] OTP for ${to}: ${code}`);
      return;
    }
    const { error } = await this.resend.emails.send({
      from: this.from,
      to,
      subject: 'Ton code de vérification HONKS',
      html: `
        <div style="font-family:monospace;max-width:480px;margin:0 auto;padding:32px;background:#0f0f0f;color:#f5f5f5;border:1px solid #2a2a2a;">
          <h1 style="font-size:28px;font-weight:900;letter-spacing:-1px;margin:0 0 24px;color:#f5c518;">HONKS</h1>
          <p style="margin:0 0 8px;font-size:14px;color:#a0a0a0;text-transform:uppercase;letter-spacing:.1em;">Code de vérification</p>
          <p style="font-size:40px;font-weight:700;letter-spacing:.3em;margin:0 0 24px;color:#f5f5f5;">${code}</p>
          <p style="font-size:12px;color:#666;margin:0;">Valable 15 minutes. Si tu n'as pas demandé ce code, ignore ce message.</p>
        </div>
      `,
    });

    if (error) {
      this.logger.error(`Failed to send OTP to ${to}: ${error.message}`);
      throw new Error(`Mail delivery failed: ${error.message}`);
    }
  }
}
