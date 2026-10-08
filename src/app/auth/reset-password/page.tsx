'use client';

import { useState } from 'react';
import Link from 'next/link';
import { resetPasswordAction } from '../actions';
import { evaluatePassword, PasswordStrength } from '@/lib/auth-validation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/components/AuthLayout';
import { InlineNotice } from '@/components/InlineNotice';
import { Eye, EyeOff, Lock, ArrowRight, Loader2 } from 'lucide-react';

export default function ResetPasswordPage() {
  const t = useTranslations('Auth');
  const tCommon = useTranslations('Common');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const strength: PasswordStrength = evaluatePassword(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');

    if (!strength.hasMinLength) {
      setServerError(t('passwordMinLength'));
      return;
    }

    if (password !== confirmPassword) {
      setServerError('Passwords do not match');
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('password', password);
    formData.append('confirmPassword', confirmPassword);

    try {
      const res = await resetPasswordAction(formData);
      if (res?.error) {
        setServerError(res.error);
        setLoading(false);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('NEXT_REDIRECT')) {
        return;
      }
      setServerError('An unexpected error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t('newPasswordTitle')}
      description={t('newPasswordSubtitle')}
      footer={
        <Button asChild variant="ghost" size="sm">
          <Link href="/auth/login">{tCommon('cancel')}</Link>
        </Button>
      }
    >
          {serverError ? <InlineNotice>{serverError}</InlineNotice> : null}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('password')}
              </Label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="pl-10 pr-10 h-12 rounded-2xl bg-background/50 border-border/80"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirmPassword" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('confirmPassword')}
              </Label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className={`pl-10 pr-10 h-12 rounded-2xl bg-background/50 border-border/80 ${
                    confirmPassword && !passwordsMatch
                      ? 'border-destructive focus-visible:ring-destructive/30'
                      : ''
                  }`}
                />
              </div>
              {confirmPassword && !passwordsMatch && (
                <span className="text-xs text-destructive">{t('passwordsDoNotMatch')}</span>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={loading}
              className="w-full mt-2 h-12 rounded-2xl font-semibold gap-2 shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('savingPassword')}
                </>
              ) : (
                <>
                  {t('saveNewPassword')}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </form>
    </AuthLayout>
  );
}
