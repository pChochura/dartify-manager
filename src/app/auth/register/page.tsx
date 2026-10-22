'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { signUpAction } from '../actions';
import { validateEmail, evaluatePassword, PasswordStrength } from '@/lib/auth-validation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/components/AuthLayout';
import { InlineNotice } from '@/components/InlineNotice';
import { TooltipGuide } from '@/components/ui/tooltip';
import { 
  Eye, 
  EyeOff, 
  Lock, 
  Mail, 
  User, 
  ArrowRight, 
  Loader2, 
  Check, 
  X,
  Target,
  Trophy,
  Building2,
} from '@/components/icons';
import { cn } from '@/lib/utils';

function RegisterForm() {
  const t = useTranslations('Auth');
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next') || '';
  const roleParam = searchParams.get('role');

  const initialRole: 'player' | 'organizer' =
    roleParam === 'organizer'
      ? 'organizer'
      : roleParam === 'player'
      ? 'player'
      : nextUrl.includes('/dashboard')
      ? 'organizer'
      : 'player';

  const [role, setRole] = useState<'player' | 'organizer'>(initialRole);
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
      setEmailError(t('emailRequired'));
      return;
    }

    if (!validateEmail(email)) {
      setEmailError(t('emailInvalid'));
      return;
    }

    if (!strength.hasMinLength) {
      setServerError(t('passwordMinLength'));
      return;
    }

    if (password !== confirmPassword) {
      setServerError(t('passwordsDoNotMatch'));
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('fullName', fullName);
    formData.append('email', email);
    formData.append('password', password);
    formData.append('confirmPassword', confirmPassword);
    formData.append('role', role);
    if (nextUrl) {
      formData.append('next', nextUrl);
    }

    const resolveErrorMessage = (errKey: string): string => {
      switch (errKey) {
        case 'userAlreadyExists':
          return t('userAlreadyExists');
        case 'emailInvalid':
          return t('emailInvalid');
        case 'passwordMinLength':
          return t('passwordMinLength');
        case 'passwordsDoNotMatch':
          return t('passwordsDoNotMatch');
        default:
          if (errKey.toLowerCase().includes('already') || errKey.toLowerCase().includes('exists')) {
            return t('userAlreadyExists');
          }
          return t('unexpectedError');
      }
    };

    try {
      const res = await signUpAction(formData);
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

  const getStrengthBarColor = (index: number) => {
    if (index >= strength.score) return 'bg-muted/60';
    if (strength.score === 1) return 'bg-rose-500';
    if (strength.score === 2) return 'bg-amber-500';
    if (strength.score === 3) return 'bg-yellow-400';
    return 'bg-emerald-500';
  };

  const loginHref = `/auth/login?role=${role}${nextUrl ? `&next=${encodeURIComponent(nextUrl)}` : ''}`;

  return (
    <AuthLayout
      title={t('registerTitle')}
      description={role === 'player' ? t('rolePlayerDesc') : t('roleOrganizerDesc')}
      footer={
        <span>
          {t('alreadyRegistered')}{' '}
          <Link href={loginHref} className="font-semibold text-primary hover:underline">
            {t('signInTitle')}
          </Link>
        </span>
      }
    >
      {/* Role Intent Switcher */}
      <div
        className="flex items-center gap-1.5 bg-transparent border-0 p-0 mb-1"
        role="tablist"
        aria-label={t('roleSelectorLabel')}
      >
        <button
          type="button"
          role="tab"
          aria-selected={role === 'player'}
          onClick={() => setRole('player')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 h-9 text-xs font-semibold rounded-xl transition-all cursor-pointer',
            role === 'player'
              ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
              : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
          )}
        >
          <Target className="size-3.5" />
          <span>{t('rolePlayer')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={role === 'organizer'}
          onClick={() => setRole('organizer')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 h-9 text-xs font-semibold rounded-xl transition-all cursor-pointer',
            role === 'organizer'
              ? 'bg-card text-foreground font-semibold shadow-xs border border-border/60'
              : 'border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60'
          )}
        >
          <Trophy className="size-3.5" />
          <span>{t('roleOrganizer')}</span>
        </button>
      </div>

      {serverError ? <InlineNotice tone="error">{serverError}</InlineNotice> : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input type="hidden" name="role" value={role} />
        {/* Full Name / Nickname / Venue */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {role === 'player' ? t('fullNamePlayer') : t('fullNameOrganizer')}
          </Label>
          <div className="relative">
            {role === 'player' ? (
              <User className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            ) : (
              <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            )}
            <Input
              id="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={role === 'player' ? t('fullNamePlayerPlaceholder') : t('fullNameOrganizerPlaceholder')}
              className="pl-10 h-11 rounded-xl bg-background/35 border-border/70"
            />
          </div>
          <p className="text-[11px] text-muted-foreground leading-normal">
            {role === 'player' ? t('fullNamePlayerHint') : t('fullNameOrganizerHint')}
          </p>
        </div>

        {/* Email */}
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
              placeholder={role === 'player' ? t('emailPlayerPlaceholder') : t('emailOrganizerPlaceholder')}
              className={`pl-10 h-11 rounded-xl bg-background/35 border-border/70 ${
                emailError ? 'border-destructive focus-visible:ring-destructive/30' : ''
              }`}
            />
          </div>
          {emailError ? (
            <span className="text-xs font-medium text-destructive">{emailError}</span>
          ) : (
            <p className="text-[11px] text-muted-foreground leading-normal">
              {role === 'player' ? t('emailPlayerHint') : t('emailOrganizerHint')}
            </p>
          )}
        </div>

        {/* Password */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('password')}
          </Label>
          <div className="relative">
            <Lock className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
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
                    <Check className="size-3.5 text-emerald-400" />
                  ) : (
                    <X className="size-3.5 text-muted-foreground/60" />
                  )}
                  <span>{t('minChars')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {strength.hasUpper && strength.hasLower ? (
                    <Check className="size-3.5 text-emerald-400" />
                  ) : (
                    <X className="size-3.5 text-muted-foreground/60" />
                  )}
                  <span>{t('upperLower')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {strength.hasNumber ? (
                    <Check className="size-3.5 text-emerald-400" />
                  ) : (
                    <X className="size-3.5 text-muted-foreground/60" />
                  )}
                  <span>{t('number')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {strength.hasSpecial ? (
                    <Check className="size-3.5 text-emerald-400" />
                  ) : (
                    <X className="size-3.5 text-muted-foreground/60" />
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
            <Lock className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••••••"
              className={`pl-10 h-11 rounded-xl bg-background/35 border-border/70 ${
                confirmPassword && !passwordsMatch
                  ? 'border-destructive focus-visible:ring-destructive/30'
                  : ''
              }`}
            />
          </div>
          {confirmPassword && !passwordsMatch && (
            <span className="text-xs font-medium text-destructive">{t('passwordsDoNotMatch')}</span>
          )}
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
              <span>{t('creatingAccount')}</span>
            </>
          ) : (
            <>
              <span>{role === 'player' ? t('registerAsPlayer') : t('registerAsOrganizer')}</span>
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
