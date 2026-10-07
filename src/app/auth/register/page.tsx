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
import { Badge } from '@/components/ui/badge';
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
    if (index >= strength.score) return 'bg-muted';
    if (strength.score === 1) return 'bg-rose-500';
    if (strength.score === 2) return 'bg-amber-500';
    if (strength.score === 3) return 'bg-yellow-400';
    return 'bg-emerald-500';
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-gradient-to-b from-primary/10 to-transparent blur-3xl pointer-events-none" />

      <Card className="w-full max-w-md border-border/80 bg-card/80 backdrop-blur-xl shadow-2xl">
        <CardHeader className="gap-5 pb-2">
          {/* Top Header with Switcher */}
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
              {t('registerTitle')}
            </CardTitle>
            <CardDescription className="pt-1">
              {t('registerSubtitle')}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5 pt-3">
          {/* Server Error */}
          {serverError && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p>{serverError}</p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            {/* Full Name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fullName" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('fullName')}
              </Label>
              <div className="relative">
                <User className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('fullNamePlaceholder')}
                  className="pl-9.5"
                />
              </div>
            </div>

            {/* Email */}
            <div className="flex flex-col gap-1.5">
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

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('password')}
              </Label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="pl-9.5 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Strength Meter */}
              {password.length > 0 && (
                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{t('strength')}</span>
                    <Badge variant="outline" className="text-[10px] py-0 px-2 font-semibold">
                      {strength.label}
                    </Badge>
                  </div>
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
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-muted-foreground pt-1">
                    <div className="flex items-center gap-1">
                      {strength.hasMinLength ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground/60" />
                      )}
                      <span>{t('minChars')}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {strength.hasUpper && strength.hasLower ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground/60" />
                      )}
                      <span>{t('upperLower')}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {strength.hasNumber ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground/60" />
                      )}
                      <span>{t('number')}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {strength.hasSpecial ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <X className="w-3 h-3 text-muted-foreground/60" />
                      )}
                      <span>{t('special')}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="confirmPassword" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('confirmPassword')}
              </Label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className={`pl-9.5 ${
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
              className="w-full mt-3 bg-gradient-to-r from-primary to-rose-600 hover:from-primary/90 hover:to-rose-500 font-semibold shadow-md shadow-primary/20 gap-2"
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

        <CardFooter className="justify-center border-t border-border/50 bg-muted/20 py-4 text-xs text-muted-foreground">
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
