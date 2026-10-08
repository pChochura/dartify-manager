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
            <CardTitle className="text-2xl font-extrabold tracking-tight">
              {t('resetPasswordTitle')}
            </CardTitle>
            <CardDescription className="text-sm">
              {t('resetPasswordSubtitle')}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="p-8 pt-2 flex flex-col gap-5">
          {serverError && (
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <p>{serverError}</p>
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <p>{successMessage}</p>
            </div>
          )}

          {!successMessage ? (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('email')}
                </Label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError('');
                    }}
                    placeholder={t('emailPlaceholder')}
                    className={`pl-10 h-12 rounded-2xl bg-background/60 ${emailError ? 'border-destructive focus-visible:ring-destructive/30' : ''}`}
                  />
                </div>
                {emailError && (
                  <span className="text-xs text-destructive">{emailError}</span>
                )}
              </div>

              <Button
                type="submit"
                size="default"
                disabled={loading}
                className="w-full mt-2 h-12 rounded-2xl font-bold gap-2 shadow-md shadow-primary/20 hover:shadow-primary/30 transition-all"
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

        <CardFooter className="p-8 pt-0 flex justify-center border-t border-border/40 mt-2 pt-6">
          <Button asChild variant="ghost" size="sm" className="rounded-xl gap-2 text-xs text-muted-foreground hover:text-foreground">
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
