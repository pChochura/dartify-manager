'use client';

import { useState } from 'react';
import Link from 'next/link';
import { forgotPasswordAction } from '../actions';
import { validateEmail } from '@/lib/auth-validation';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Mail, ArrowLeft, ArrowRight, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const t = useTranslations('Auth');
  const tCommon = useTranslations('Common');

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');
    setSuccessMessage('');
    setEmailError('');

    if (!email) {
      setEmailError('Email is required');
      return;
    }

    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('email', email);

    try {
      const res = await forgotPasswordAction(formData);
      if (res?.error) {
        setServerError(res.error);
      } else if (res?.success) {
        setSuccessMessage(res.message || 'Password reset link sent to your email.');
      }
    } catch {
      setServerError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-gradient-to-b from-primary/10 to-transparent blur-3xl pointer-events-none" />

      <Card className="w-full max-w-md border-border/80 bg-card/80 backdrop-blur-xl shadow-2xl">
        <CardHeader className="gap-5 pb-2">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-primary via-rose-600 to-amber-600 flex items-center justify-center font-bold text-white shadow-lg shadow-primary/20 group-hover:scale-105 transition-transform">
                🎯
              </div>
              <span className="font-extrabold text-lg tracking-tight">
                {tCommon('appName')}
              </span>
            </Link>
            <LanguageSwitcher />
          </div>

          <div>
            <CardTitle className="text-2xl font-bold tracking-tight">
              {t('resetPasswordTitle')}
            </CardTitle>
            <CardDescription className="pt-1">
              {t('resetPasswordSubtitle')}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5 pt-3">
          {serverError && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p>{serverError}</p>
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <p>{successMessage}</p>
            </div>
          )}

          {!successMessage ? (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('email')}
                </Label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError('');
                    }}
                    placeholder={t('emailPlaceholder')}
                    className={`pl-9.5 ${emailError ? 'border-destructive focus-visible:ring-destructive/30' : ''}`}
                  />
                </div>
                {emailError && (
                  <span className="text-xs text-destructive">{emailError}</span>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full mt-2 bg-gradient-to-r from-primary to-rose-600 hover:from-primary/90 hover:to-rose-500 font-semibold shadow-md shadow-primary/20 gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('sending')}
                  </>
                ) : (
                  <>
                    {t('sendRecoveryLink')}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          ) : null}
        </CardContent>

        <CardFooter className="justify-center border-t border-border/50 bg-muted/20 py-4">
          <Button asChild variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground">
            <Link href="/auth/login">
              <ArrowLeft className="w-4 h-4" />
              {t('backToSignIn')}
            </Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
