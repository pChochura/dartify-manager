'use client';

import { useState } from 'react';
import Link from 'next/link';
import { forgotPasswordAction } from '../actions';
import { validateEmail } from '@/lib/auth-validation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/components/AuthLayout';
import { InlineNotice } from '@/components/InlineNotice';
import { Mail, ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const t = useTranslations('Auth');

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
    <AuthLayout
      title={t('resetPasswordTitle')}
      description={t('resetPasswordSubtitle')}
      footer={
        <Button asChild variant="ghost" size="sm">
          <Link href="/auth/login">
            <ArrowLeft className="size-4" />
            {t('backToSignIn')}
          </Link>
        </Button>
      }
    >
          {serverError ? <InlineNotice>{serverError}</InlineNotice> : null}

          {successMessage ? <InlineNotice tone="success">{successMessage}</InlineNotice> : null}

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
    </AuthLayout>
  );
}
