'use client';

import { useState } from 'react';
import Link from 'next/link';
import { signUpAction } from '../actions';
import { validateEmail, evaluatePassword, PasswordStrength } from '@/lib/auth-validation';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { 
  Eye, 
  EyeOff, 
  Lock, 
  Mail, 
  User, 
  ArrowRight, 
  AlertCircle, 
  Loader2, 
  Check, 
  X 
} from 'lucide-react';

export default function RegisterPage() {
  const t = useTranslations('Auth');
  const tCommon = useTranslations('Common');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  const [emailError, setEmailError] = useState('');
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const strength: PasswordStrength = evaluatePassword(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');
    setEmailError('');

    if (!email) {
      setEmailError('Email is required');
      return;
    }

    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address');
      return;
    }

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
    formData.append('fullName', fullName);
    formData.append('email', email);
    formData.append('password', password);
    formData.append('confirmPassword', confirmPassword);

    try {
      const res = await signUpAction(formData);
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

  const getStrengthBarColor = (index: number) => {
    if (index >= strength.score) return 'bg-muted/80';
    if (strength.score === 1) return 'bg-rose-500';
    if (strength.score === 2) return 'bg-amber-500';
    if (strength.score === 3) return 'bg-yellow-400';
    return 'bg-emerald-500';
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
              {t('registerTitle')}
            </CardTitle>
            <CardDescription className="text-sm">
              {t('registerSubtitle')}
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

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Full Name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fullName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('fullName')}
              </Label>
              <div className="relative">
                <User className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('fullNamePlaceholder')}
                  className="pl-10 h-12 rounded-2xl bg-background/60"
                />
              </div>
            </div>

            {/* Email */}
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

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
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
                  className="pl-10 pr-10 h-12 rounded-2xl bg-background/60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Strength Meter */}
              {password.length > 0 && (
                <div className="flex flex-col gap-2 pt-1">
                  <div className="grid grid-cols-4 gap-1.5 h-1.5">
                    {[0, 1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className={`h-full rounded-full transition-all duration-300 ${getStrengthBarColor(
                          idx
                        )}`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      {strength.hasMinLength ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-muted-foreground/60" />
                      )}
                      <span>{t('minChars')}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {strength.hasUpper && strength.hasLower ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-muted-foreground/60" />
                      )}
                      <span>{t('upperLower')}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {strength.hasNumber ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-muted-foreground/60" />
                      )}
                      <span>{t('number')}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {strength.hasSpecial ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-muted-foreground/60" />
                      )}
                      <span>{t('special')}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirmPassword" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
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
                  className={`pl-10 h-12 rounded-2xl bg-background/60 ${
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
              size="default"
              disabled={loading}
              className="w-full mt-2 h-12 rounded-2xl font-bold gap-2 shadow-md shadow-primary/20 hover:shadow-primary/30 transition-all"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('creatingAccount')}
                </>
              ) : (
                <>
                  {t('createAccount')}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="p-8 pt-0 justify-center border-t border-border/40 py-5 text-xs text-muted-foreground">
          <span>
            {t('alreadyRegistered')}{' '}
            <Link
              href="/auth/login"
              className="text-primary hover:underline font-semibold"
            >
              {t('signInTitle')}
            </Link>
          </span>
        </CardFooter>
      </Card>
    </div>
  );
}
