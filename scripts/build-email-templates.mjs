// Generates supabase/templates/*.html. Run: npm run emails:build
// Emails are Polish only.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'templates');

const templates = {
  confirmation: {
    en: ['Confirm your email', 'Thanks for signing up for Dartify. Confirm your email address to get started.', 'Confirm email'],
    pl: ['Potwierdź adres e-mail', 'Dziękujemy za rejestrację w Dartify. Potwierdź adres e-mail, aby zacząć.', 'Potwierdź e-mail'],
    url: '{{ .ConfirmationURL }}',
  },
  recovery: {
    en: ['Reset your password', 'We received a request to reset your password. If it was not you, ignore this email.', 'Reset password'],
    pl: ['Zresetuj hasło', 'Otrzymaliśmy prośbę o zresetowanie hasła. Jeśli to nie Ty, zignoruj tę wiadomość.', 'Zresetuj hasło'],
    url: '{{ .ConfirmationURL }}',
  },
  invite: {
    en: ['You have been invited', 'You were invited to join Dartify. Accept the invitation to create your account.', 'Accept invitation'],
    pl: ['Masz zaproszenie', 'Zaproszono Cię do Dartify. Zaakceptuj zaproszenie, aby utworzyć konto.', 'Przyjmij zaproszenie'],
    url: '{{ .ConfirmationURL }}',
  },
  magic_link: {
    en: ['Your sign-in link', 'Use the button below to sign in to Dartify. The link expires soon and works once.', 'Sign in'],
    pl: ['Twój link do logowania', 'Użyj przycisku poniżej, aby zalogować się do Dartify. Link wygasa i działa jednorazowo.', 'Zaloguj się'],
    url: '{{ .ConfirmationURL }}',
  },
  email_change: {
    en: ['Confirm your new email', 'Confirm the change of your Dartify email address to {{ .NewEmail }}.', 'Confirm change'],
    pl: ['Potwierdź nowy adres e-mail', 'Potwierdź zmianę adresu e-mail w Dartify na {{ .NewEmail }}.', 'Potwierdź zmianę'],
    url: '{{ .ConfirmationURL }}',
  },
};

const reauth = {
  en: ['Confirm it is you', 'Enter this code to confirm your identity:'],
  pl: ['Potwierdź swoją tożsamość', 'Wpisz ten kod, aby potwierdzić tożsamość:'],
};

const shell = (title, body, action) => `<!doctype html>
<html lang="pl">
<body style="margin:0;padding:0;background:#1c2128;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#1c2128;padding:32px 16px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#242b33;border:1px solid #38414b;border-radius:16px;">
<tr><td style="padding:32px;">
<p style="margin:0 0 24px;font-size:14px;font-weight:700;letter-spacing:0.12em;color:#e5446d;">DARTIFY</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#e6e9ed;">${title}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#a9b1bb;">${body}</p>
${action}
</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#7d8794;">Dartify</p>
</td></tr>
</table>
</body>
</html>
`;

const button = (url, label) =>
  `<a href="${url}" style="display:inline-block;background:#e5446d;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 24px;border-radius:12px;">${label}</a>`;

const localized = (render) => render('pl');

mkdirSync(outDir, { recursive: true });

for (const [name, t] of Object.entries(templates)) {
  const html = shell(
    localized((l) => t[l][0]),
    localized((l) => t[l][1]),
    localized((l) => button(t.url, t[l][2])),
  );
  writeFileSync(join(outDir, `${name}.html`), html);
}

writeFileSync(
  join(outDir, 'reauthentication.html'),
  shell(
    localized((l) => reauth[l][0]),
    localized((l) => reauth[l][1]),
    `<p style="margin:0;font-family:ui-monospace,Menlo,monospace;font-size:28px;letter-spacing:0.3em;color:#e6e9ed;">{{ .Token }}</p>`,
  ),
);
