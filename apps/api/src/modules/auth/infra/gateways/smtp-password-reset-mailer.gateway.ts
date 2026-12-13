import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { PasswordResetMailer } from '../../domain/gateways/password-reset-mailer.gateway';

@Injectable()
export class SmtpPasswordResetMailerGateway implements PasswordResetMailer {
  private readonly transport?: ReturnType<typeof nodemailer.createTransport>;
  private readonly panelUrl?: URL;
  private readonly from?: string;

  constructor(config: ConfigService) {
    const smtp = config.get<string>('PASSWORD_RESET_SMTP_URL')?.trim();
    const panel = config.get<string>('PASSWORD_RESET_PANEL_URL')?.trim();
    const from = config.get<string>('PASSWORD_RESET_EMAIL_FROM')?.trim();
    if (!smtp && !panel && !from) {
      return;
    }
    if (!smtp || !panel || !from) {
      throw new Error('Configure PASSWORD_RESET_SMTP_URL, PASSWORD_RESET_PANEL_URL e PASSWORD_RESET_EMAIL_FROM em conjunto.');
    }

    let smtpUrl: URL;
    let panelUrl: URL;
    try {
      smtpUrl = new URL(smtp);
      panelUrl = new URL(panel);
    } catch {
      throw new Error('As URLs de recuperação de senha devem ser absolutas e válidas.');
    }
    if (!['smtp:', 'smtps:'].includes(smtpUrl.protocol) || !smtpUrl.hostname) {
      throw new Error('PASSWORD_RESET_SMTP_URL deve usar smtp:// ou smtps://.');
    }

    const localPanel = panelUrl.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(panelUrl.hostname);
    if ((!localPanel && panelUrl.protocol !== 'https:') || panelUrl.username || panelUrl.password) {
      throw new Error('PASSWORD_RESET_PANEL_URL deve usar HTTPS fora do ambiente local e excluir credenciais.');
    }

    const secure = smtpUrl.protocol === 'smtps:';
    this.transport = nodemailer.createTransport({
      host: smtpUrl.hostname,
      port: smtpUrl.port ? Number(smtpUrl.port) : secure ? 465 : 587,
      secure,
      requireTLS: !secure,
      auth: smtpUrl.username ? {
        user: decodeURIComponent(smtpUrl.username), pass: decodeURIComponent(smtpUrl.password),
      } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    this.panelUrl = panelUrl;
    this.from = from;
  }

  isConfigured() {
    return Boolean(this.transport);
  }

  async send(email: string, tenantSlug: string, token: string): Promise<void> {
    if (!this.transport || !this.panelUrl || !this.from) {
      return;
    }
    const link = new URL(this.panelUrl);
    link.hash = new URLSearchParams({ tenantSlug, token }).toString();
    try {
      await this.transport.sendMail({
        from: this.from,
        to: email,
        subject: 'Recuperação de senha do painel',
        text: [
          'Abra este link para definir uma nova senha do painel:',
          link.toString(),
          'O link expira em 30 minutos e pode ser usado uma vez.',
          'Se você não solicitou a recuperação, ignore este e-mail.',
        ].join('\n\n'),
      });
    } catch {
      throw new Error('Falha no transporte SMTP da recuperação de senha.');
    }
  }
}
