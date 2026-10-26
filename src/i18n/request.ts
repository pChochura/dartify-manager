import { getRequestConfig } from 'next-intl/server';
import { cookies, headers } from 'next/headers';
import Negotiator from 'negotiator';

export const locales = ['en', 'pl'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'pl';

export function getLocaleFromHeaders(): Locale {
  const headerList = headers();

  // 0. Explicit locale from middleware (e.g. from ?lang= or ?locale= query parameter)
  const explicitLocale = headerList.get('x-next-locale') as Locale | null;
  if (explicitLocale && locales.includes(explicitLocale)) {
    return explicitLocale;
  }

  // 1. Check for manual user choice saved in cookie
  const cookieStore = cookies();
  const savedLocale = cookieStore.get('NEXT_LOCALE')?.value as Locale | undefined;
  if (savedLocale && locales.includes(savedLocale)) {
    return savedLocale;
  }

  // 2. Detect browser / OS system language from Accept-Language header
  const acceptLanguage = headerList.get('accept-language');
  if (acceptLanguage) {
    const negotiator = new Negotiator({
      headers: { 'accept-language': acceptLanguage },
    });
    const languages = negotiator.languages();
    for (const lang of languages) {
      const code = lang.toLowerCase().split('-')[0] as Locale;
      if (locales.includes(code)) {
        return code;
      }
    }
  }

  // 3. Fallback to default
  return defaultLocale;
}

export default getRequestConfig(async () => {
  const locale = getLocaleFromHeaders();

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
