'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { signInAction } from '../actions';
import { validateEmail } from '@/lib/auth-validation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/components/AuthLayout';
import { InlineNotice } from '@/components/InlineNotice';
import { TooltipGuide } from '@/components/ui/tooltip';
import { Eye, EyeOff, Lock, Mail, ArrowRight, Loader2 } from '@/components/icons';

function LoginForm() {
  const t = useTranslations('Auth');
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next') || '';
  const reason = searchParams.get('reason');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');
    setEmailError('');

    if (!email) {
      setEmailError(t('emailRequired'));
      return;
    }

    if (!validateEmail(email)) {
      setEmailError(t('emailInvalid'));
      return;
    }

    if (!password) {
      setServerError(t('passwordRequired'));
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('email', email);
    formData.append('password', password);
    if (nextUrl) {
      formData.append('next', nextUrl);
    }

    const resolveErrorMessage = (errKey: string): string => {
      switch (errKey) {
        case 'invalidCredentials':
          return t('invalidCredentials');
        case 'emailNotConfirmed':
          return t('emailNotConfirmed');
        case 'tooManyRequests':
          return t('tooManyRequests');
        case 'userNotFound':
          return t('userNotFound');
        case 'userDisabled':
          return t('userDisabled');
        case 'emailInvalid':
          return t('emailInvalid');
        case 'passwordRequired':
          return t('passwordRequired');
        default:
          if (errKey.toLowerCase().includes('invalid')) return t('invalidCredentials');
          if (errKey.toLowerCase().includes('email')) return t('emailInvalid');
          return t('unexpectedError');
      }
    };

    try {
      const res = await signInAction(formData);
      if (res?.error) {
        setServerError(resolveErrorMessage(res.error));
        setLoading(false);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return;
      }
      setServerError(t('unexpectedError'));
      setLoading(false);
    }
  };

  const registerHref = `/auth/register${nextUrl ? `?next=${encodeURIComponent(nextUrl)}` : ''}`;

  return (
    <AuthLayout
      title={t('signInTitle')}
      description={t('rolePlayerDesc')}
      footer={
        <span>
          {t('dontHaveAccount')}{' '}
          <Link href={registerHref} className="font-semibold text-primary hover:underline">
            {t('createAccount')}
          </Link>
        </span>
      }
    >
      {reason === 'session_revoked' || reason === 'session_terminated' ? (
        <InlineNotice tone="information">{t('sessionRevokedNotice')}</InlineNotice>
      ) : null}
      {serverError ? <InlineNotice tone="error">{serverError}</InlineNotice> : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Email Field */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('email')}
          </Label>
          <div className="relative">
            <Mail className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError('');
              }}
              placeholder={t('emailPlayerPlaceholder')}
              className={`pl-10 h-11 rounded-xl bg-background/35 border-border/70 ${
                emailError ? 'border-destructive focus-visible:ring-destructive/30' : ''
              }`}
            />
          </div>
          {emailError && (
            <span className="text-xs font-medium text-destructive">{emailError}</span>
          )}
        </div>

        {/* Password Field */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('password')}
            </Label>
            <Link
              href="/auth/forgot-password"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {t('forgotPassword')}
            </Link>
          </div>
          <div className="relative">
            <Lock className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="pl-10 pr-11 h-11 rounded-xl bg-background/35 border-border/70"
            />
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
              <TooltipGuide content={showPassword ? t('hidePassword') : t('showPassword')} side="left">
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                  className="size-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </TooltipGuide>
            </div>
          </div>
        </div>

        {/* Submit CTA */}
        <Button
          type="submit"
          size="default"
          disabled={loading}
          className="w-full mt-2 h-11 rounded-xl font-bold gap-2 shadow-md shadow-primary/20 hover:shadow-primary/30 transition-all"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>{t('signingIn')}</span>
            </>
          ) : (
            <>
              <span>{t('signInTitle')}</span>
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
