'use client';

import { useState } from 'react';
import Link from 'next/link';
import { resetPasswordAction } from '../actions';
import { evaluatePassword, PasswordStrength } from '@/lib/auth-validation';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Eye, EyeOff, Lock, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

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
      setServerError('Password must be at least 8 characters long');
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
    <div className="min-h-screen flex items-center justify-center p-6 bg-background antialiased relative">
      <Card className="w-full max-w-md border border-border/70 bg-card/50 backdrop-blur-md shadow-2xl rounded-3xl">
        <CardHeader className="p-8 pb-4 gap-6">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-rose-600 flex items-center justify-center text-sm shadow-xs group-hover:scale-105 transition-transform">
                🎯
              </div>
              <span className="font-bold text-lg tracking-tight">
                {tCommon('appName')}
              </span>
            </Link>
            <LanguageSwitcher />
          </div>

          <div className="flex flex-col gap-1.5">
            <CardTitle className="text-2xl font-bold tracking-tight">
              Set New Password
            </CardTitle>
            <CardDescription className="text-sm">
              Enter your new secure password below
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="p-8 pt-2 flex flex-col gap-5">
          {serverError && (
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <p>{serverError}</p>
            </div>
          )}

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
                  Updating password...
                </>
              ) : (
                <>
                  Save Password & Continue
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="p-8 pt-0 flex justify-center border-t border-border/40 mt-2 pt-6">
          <Button asChild variant="ghost" size="sm" className="rounded-xl text-xs text-muted-foreground hover:text-foreground">
            <Link href="/auth/login">
              {tCommon('cancel')}
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
