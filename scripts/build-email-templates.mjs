// Generates supabase/templates/*.html. Run: npm run emails:build
// Emails are Polish only (light theme matching Dartify design system).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'templates');

const templates = {
  confirmation: {
    en: [
      'Confirm your email',
      'Thanks for signing up for Dartify! Confirm your email address to activate your account and join tournaments.',
      'Confirm email address',
      'This activation link is valid for 60 minutes. If you did not create an account in Dartify, you can safely ignore this email.',
    ],
    pl: [
      'Potwierdź swój adres e-mail',
      'Dziękujemy za rejestrację w Dartify! Potwierdź swój adres e-mail, aby aktywować konto i dołączyć do turniejów.',
      'Potwierdź adres e-mail',
      'Link aktywacyjny jest ważny przez 60 minut. Jeśli nie zakładałeś konta w Dartify, możesz bezpiecznie zignorować tę wiadomość.',
    ],
    url: '{{ .ConfirmationURL }}',
  },
  recovery: {
    en: [
      'Reset your password',
      'We received a request to reset your Dartify password. Click the button below to set a new password.',
      'Reset password',
      'If you did not request a password reset, you can safely ignore this email — your current password remains secure.',
    ],
    pl: [
      'Zresetuj swoje hasło',
      'Otrzymaliśmy prośbę o zresetowanie hasła do Twojego konta w Dartify. Kliknij przycisk poniżej, aby ustawić nowe hasło.',
      'Zresetuj hasło',
      'Jeśli to nie Ty prosiłeś o zmianę hasła, zignoruj tę wiadomość — Twoje obecne hasło pozostanie bezpieczne i niezmienione.',
    ],
    url: '{{ .ConfirmationURL }}',
  },
  invite: {
    en: [
      'You have been invited to Dartify',
      'You have been invited to join the Dartify platform. Accept the invitation to create your account and get started.',
      'Accept invitation',
      'This invitation is tied to your email address. If you did not expect this invite, you can safely ignore this message.',
    ],
    pl: [
      'Masz zaproszenie do Dartify',
      'Zaproszono Cię do dołączenia do platformy Dartify. Zaakceptuj zaproszenie, aby utworzyć konto i rozpocząć rozgrywki.',
      'Przyjmij zaproszenie',
      'Zaproszenie jest przypisane do Twojego adresu e-mail. Jeśli nie spodziewałeś się zaproszenia, możesz zignorować tę wiadomość.',
    ],
    url: '{{ .ConfirmationURL }}',
  },
  magic_link: {
    en: [
      'Your sign-in link',
      'Use the button below to sign in to your Dartify account without a password.',
      'Sign in to Dartify',
      'This single-use link expires in 60 minutes. For security reasons, never share this link with anyone.',
    ],
    pl: [
      'Twój link do logowania',
      'Użyj poniższego przycisku, aby zalogować się do swojego konta w Dartify bez podawania hasła.',
      'Zaloguj się do Dartify',
      'Link działa jednorazowo i wygasa po 60 minutach. Ze względów bezpieczeństwa nikomu go nie udostępniaj.',
    ],
    url: '{{ .ConfirmationURL }}',
  },
  email_change: {
    en: [
      'Confirm your new email address',
      'A request was made to update your Dartify email address to <strong style="color:#10161e;">{{ .NewEmail }}</strong>. Confirm this change to update your profile.',
      'Confirm new email',
      'If you did not initiate this change, please sign in to your account immediately to secure your profile or contact an administrator.',
    ],
    pl: [
      'Potwierdź nowy adres e-mail',
      'Zgłoszono zmianę adresu e-mail powiązanego z Twoim kontem w Dartify na <strong style="color:#10161e;">{{ .NewEmail }}</strong>. Potwierdź tę zmianę, aby zaktualizować dane konta.',
      'Potwierdź nowy e-mail',
      'Jeśli to nie Ty inicjowałeś zmianę, natychmiast skontaktuj się z administratorem lub zaloguj się na swoje konto, aby zabezpieczyć profil.',
    ],
    url: '{{ .ConfirmationURL }}',
  },
};

const reauth = {
  en: [
    'Confirm your identity',
    'Enter the one-time verification code in the application to confirm your operation:',
    'This verification code expires shortly. For security reasons, do not share it with third parties.',
  ],
  pl: [
    'Potwierdź swoją tożsamość',
    'Wpisz poniższy jednorazowy kod w aplikacji, aby potwierdzić operację i zweryfikować tożsamość:',
    'Kod weryfikacyjny wygasa po krótkim czasie. Ze względów bezpieczeństwa nikomu go nie przekazuj.',
  ],
};

const shell = (title, body, action, notice) => `<!doctype html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef1f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;color:#10161e;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef1f5;width:100%;padding:40px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;background-color:#ffffff;border:1px solid #e2e6eb;border-radius:16px;box-shadow:0 4px 20px -2px rgba(16,22,30,0.05);overflow:hidden;">
          <tr>
            <td style="padding:32px 32px 28px;">
              <!-- Brand Header Lockup -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-bottom:1px solid #e2e6eb;padding-bottom:20px;margin-bottom:24px;">
                <tr>
                  <td valign="middle" style="line-height:1;">
                    <a href="{{ .SiteURL }}" target="_blank" style="text-decoration:none;display:inline-block;">
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <td valign="middle" style="padding-right:10px;">
                            <img src="{{ .SiteURL }}/logo-light.png" alt="Dartify" width="36" height="36" style="display:block;border-radius:10px;width:36px;height:36px;border:0;outline:none;" />
                          </td>
                          <td valign="middle">
                            <span style="font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#10161e;vertical-align:middle;">Dartify</span>
                          </td>
                        </tr>
                      </table>
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Main Title and Intro -->
              <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;line-height:1.3;color:#10161e;letter-spacing:-0.01em;">${title}</h1>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#526071;">${body}</p>

              <!-- Action / CTA / OTP -->
              ${action}

              <!-- Security / Expiry Disclaimer -->
              ${notice ? `<p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#8c97a7;">${notice}</p>` : ''}
            </td>
          </tr>
        </table>

        <!-- Footer -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;margin-top:20px;">
          <tr>
            <td align="center" style="font-size:11px;line-height:1.6;color:#8c97a7;text-align:center;padding:0 12px;">
              <p style="margin:0 0 4px;font-weight:600;color:#526071;">Dartify · System zarządzania turniejami darta</p>
              <p style="margin:0 0 6px;color:#8c97a7;">Paweł Chochura (Androidable) · Hadle Szklarskie 374, 37-232 Jawornik Polski · NIP: 5170429526</p>
              <p style="margin:0 0 8px;">
                <a href="{{ .SiteURL }}/terms" target="_blank" style="color:#526071;text-decoration:underline;">Regulamin serwisu</a>
                &nbsp;·&nbsp;
                <a href="{{ .SiteURL }}/privacy" target="_blank" style="color:#526071;text-decoration:underline;">Polityka prywatności</a>
                &nbsp;·&nbsp;
                <a href="mailto:dartify.contact+privacy@gmail.com" style="color:#526071;text-decoration:underline;">Kontakt</a>
              </p>
              <p style="margin:0;font-size:10px;color:#a0abb8;">Wiadomość wygenerowana automatycznie, prosimy na nią nie odpowiadać.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

const button = (url, label) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;">
  <tr>
    <td align="center" style="border-radius:12px;background-color:#d91c12;">
      <a href="${url}" target="_blank" style="display:inline-block;background-color:#d91c12;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 24px;border-radius:12px;line-height:1.2;">${label}</a>
    </td>
  </tr>
</table>
<div style="margin:0 0 4px;font-size:12px;color:#8c97a7;line-height:1.4;">Jeśli przycisk nie działa, skopiuj i wklej poniższy link w oknie przeglądarki:</div>
<div style="background-color:#f4f6f8;border:1px solid #e2e6eb;border-radius:10px;padding:10px 12px;font-size:12px;color:#526071;word-break:break-all;line-height:1.4;">
  <a href="${url}" target="_blank" style="color:#526071;text-decoration:none;">${url}</a>
</div>
`;

const otpBox = (token) => `
<div style="background-color:#f4f6f8;border:2px dashed #acb6c3;border-radius:12px;padding:20px 16px;text-align:center;margin:0 0 8px;">
  <span style="font-family:ui-monospace,Menlo,Monaco,'Cascadia Mono',Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:0.35em;color:#10161e;display:inline-block;padding-left:0.35em;">${token}</span>
</div>
`;

const localized = (render) => render('pl');

mkdirSync(outDir, { recursive: true });

for (const [name, t] of Object.entries(templates)) {
  const html = shell(
    localized((l) => t[l][0]),
    localized((l) => t[l][1]),
    localized((l) => button(t.url, t[l][2])),
    localized((l) => t[l][3]),
  );
  writeFileSync(join(outDir, `${name}.html`), html);
}

writeFileSync(
  join(outDir, 'reauthentication.html'),
  shell(
    localized((l) => reauth[l][0]),
    localized((l) => reauth[l][1]),
    otpBox('{{ .Token }}'),
    localized((l) => reauth[l][2]),
  ),
);
console.log('Successfully generated Supabase email templates in Polish (light theme).');
