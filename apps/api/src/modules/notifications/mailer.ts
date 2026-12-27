import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type Mail = { to: string; name: string | null; title: string; body: string; link: string | null };

const TIMEOUT_MS = 10_000;
const escape = (text: string) => text.replace(/[&<>"']/g, (symbol) => `&#${symbol.charCodeAt(0)};`);

/** Надсилає листи через HTTPS API Brevo: звичайні поштові порти на безкоштовному Render закриті. */
@Injectable()
export class Mailer {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  get isEnabled(): boolean {
    return Boolean(this.config.get('BREVO_API_KEY') && this.config.get('MAIL_FROM'));
  }

  async send(mail: Mail): Promise<void> {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': this.config.getOrThrow<string>('BREVO_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Alterwear', email: this.config.getOrThrow<string>('MAIL_FROM') },
        to: [{ email: mail.to, ...(mail.name ? { name: mail.name } : {}) }],
        subject: mail.title,
        htmlContent: this.html(mail),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Brevo відповів ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }

  private html({ name, title, body, link }: Mail): string {
    const site = this.config.getOrThrow<string>('WEB_ORIGIN');
    const button = link
      ? `<p style="margin:28px 0"><a href="${escape(site + link)}" style="background:#ff9440;color:#0b0a0a;padding:12px 24px;border-radius:8px;font-weight:bold;text-decoration:none">Відкрити на сайті</a></p>`
      : '';
    return `<!doctype html><html lang="uk"><body style="margin:0;background:#f6efe6;font-family:Georgia,serif;color:#171514">
<div style="max-width:520px;margin:0 auto;padding:32px 20px;font-size:17px;line-height:1.5">
<p style="font-size:26px;font-style:italic;margin:0 0 24px">Alterwear</p>
<h1 style="font-size:22px;margin:0 0 12px">${escape(title)}</h1>
${name ? `<p>${escape(name)}, вітаємо!</p>` : ''}<p>${escape(body)}</p>${button}
<p style="font-size:13px;color:#6b625b;margin-top:36px">Не хочете листів? Вимкніть їх у розділі <a href="${escape(site)}/account" style="color:#6b625b">Мої дані</a>.</p>
</div></body></html>`;
  }
}
