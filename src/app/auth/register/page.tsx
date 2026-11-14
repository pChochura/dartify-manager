'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { signUpAction } from '../actions';
import { validateEmail, evaluatePassword, PasswordStrength } from '@/lib/auth-validation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CheckboxField } from '@/components/ui/checkbox';
import { AuthLayout } from '@/components/AuthLayout';
import { InlineNotice } from '@/components/InlineNotice';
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
  Building2,
  MapPin,
  Phone,
} from '@/components/icons';

function RegisterForm() {
  const t = useTranslations('Auth');
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next') || '';
  const roleParam = searchParams.get('role');

  const initialRequestOrganizer =
    roleParam === 'organizer' || nextUrl.includes('/dashboard');

  const [requestOrganizer, setRequestOrganizer] = useState(initialRequestOrganizer);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Organizer application fields
  const [venueName, setVenueName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  
  const [fullNameError, setFullNameError] = useState('');
  const [venueNameError, setVenueNameError] = useState('');
  const [cityError, setCityError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const strength: PasswordStrength = evaluatePassword(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError('');
    setEmailError('');
    setFullNameError('');
    setVenueNameError('');
    setCityError('');

    let hasClientError = false;

    if (requestOrganizer) {
      if (!venueName.trim()) {
        setVenueNameError(t('venueNameRequired'));
        hasClientError = true;
      }
      if (!city.trim()) {
        setCityError(t('cityRequired'));
        hasClientError = true;
      }
    }

    if (!email) {
      setEmailError(t('emailRequired'));
      hasClientError = true;
    } else if (!validateEmail(email)) {
      setEmailError(t('emailInvalid'));
      hasClientError = true;
    }

    if (!strength.hasMinLength) {
      setServerError(t('passwordMinLength'));
      hasClientError = true;
    } else if (password !== confirmPassword) {
      setServerError(t('passwordsDoNotMatch'));
      hasClientError = true;
    }

    if (hasClientError) {
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('fullName', fullName);
    formData.append('email', email);
    formData.append('password', password);
    formData.append('confirmPassword', confirmPassword);
    formData.append('role', requestOrganizer ? 'organizer' : 'player');
    formData.append('requestOrganizer', requestOrganizer ? 'true' : 'false');
    if (requestOrganizer) {
      formData.append('venueName', venueName);
      formData.append('city', city);
      formData.append('phone', phone);
      formData.append('notes', notes);
    }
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
        case 'fullNameRequired':
          return t('fullNameRequired');
        case 'venueNameRequired':
          return t('venueNameRequired');
        case 'cityRequired':
          return t('cityRequired');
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

  const loginParams = new URLSearchParams();
  if (requestOrganizer) loginParams.set('role', 'organizer');
  if (nextUrl) loginParams.set('next', nextUrl);
  const loginHref = `/auth/login${loginParams.toString() ? `?${loginParams.toString()}` : ''}`;

  return (
    <AuthLayout
      title={t('registerTitle')}
      description={t('rolePlayerDesc')}
      footer={
        <span>
          {t('alreadyRegistered')}{' '}
          <Link href={loginHref} className="font-semibold text-primary hover:underline">
            {t('signInTitle')}
          </Link>
        </span>
      }
      secondaryCard={
        requestOrganizer ? (
          <>
            {/* Editorial Heading */}
            <div className="flex flex-col gap-1.5 px-6 pt-7 pb-2 sm:px-8 sm:pt-8 sm:pb-2">
              <div className="flex items-center gap-2">
                <Building2 className="size-5 text-primary shrink-0" />
                <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
                  {t('organizerSectionTitle')}
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t('roleOrganizerDesc')}
              </p>
            </div>

            {/* Form Body */}
            <div className="flex flex-col gap-4 p-6 pt-3 sm:px-8 sm:pb-8">
              <InlineNotice tone="information">
                {t('organizerApprovalNotice')}
              </InlineNotice>

              {/* Club / Venue Name (Required) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="venueName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('venueName')} <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Building2 className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="venueName"
                    name="venueName"
                    form="register-form"
                    type="text"
                    value={venueName}
                    onChange={(e) => {
                      setVenueName(e.target.value);
                      if (venueNameError) setVenueNameError('');
                    }}
                    placeholder={t('venueNamePlaceholder')}
                    className={`pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-xs sm:text-sm ${
                      venueNameError ? 'border-destructive focus-visible:ring-destructive/30' : ''
                    }`}
                  />
                </div>
                {venueNameError ? (
                  <span className="text-xs font-medium text-destructive">{venueNameError}</span>
                ) : (
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    {t('venueNameHint')}
                  </p>
                )}
              </div>

              {/* City / Region (Required) */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="city" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('city')} <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <MapPin className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="city"
                    name="city"
                    form="register-form"
                    type="text"
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      if (cityError) setCityError('');
                    }}
                    placeholder={t('cityPlaceholder')}
                    className={`pl-10 h-11 rounded-xl bg-background/35 border-border/70 text-xs sm:text-sm ${
                      cityError ? 'border-destructive focus-visible:ring-destructive/30' : ''
                    }`}
                  />
                </div>
                {cityError ? (
                  <span className="text-xs font-medium text-destructive">{cityError}</span>
                ) : (
                  <p className="text-[11px] text-muted-foreground leading-normal">
                    {t('cityHint')}
                  </p>
                )}
              </div>

              {/* Contact Phone (Optional) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t('phone')}
                  </Label>
                  <span className="text-[11px] text-muted-foreground font-normal">
                    {t('optional')}
                  </span>
                </div>
                <div className="relative">
                  <Phone className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="phone"
                    name="phone"
                    form="register-form"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t('phonePlaceholder')}
                    className="pl-10 h-11 rounded-xl bg-background/35 border-border/70 font-mono text-xs sm:text-sm"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground leading-normal">
                  {t('phoneHint')}
                </p>
              </div>

              {/* Notes / Message to Administrator (Optional) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="notes" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t('notes')}
                  </Label>
                  <span className="text-[11px] text-muted-foreground font-normal">
                    {t('optional')}
                  </span>
                </div>
                <Textarea
                  id="notes"
                  name="notes"
                  form="register-form"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('notesPlaceholder')}
                  rows={3}
                  className="min-h-[80px] rounded-xl bg-background/35 border-border/70 text-xs sm:text-sm"
                />
                <p className="text-[11px] text-muted-foreground leading-normal">
                  {t('notesHint')}
                </p>
              </div>

              {/* Submit CTA */}
              <Button
                type="submit"
                form="register-form"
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
                    <span>{t('registerAsOrganizer')}</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>

              {/* Legal Consent Notice */}
              <p className="text-center text-xs text-muted-foreground/80 leading-relaxed px-1 pt-1">
                {t.rich('termsNotice', {
                  terms: (chunks) => (
                    <Link
                      href="/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-primary hover:underline"
                    >
                      {chunks}
                    </Link>
                  ),
                  privacy: (chunks) => (
                    <Link
                      href="/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-primary hover:underline"
                    >
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            </div>
          </>
        ) : undefined
      }
    >
      {serverError ? <InlineNotice tone="error">{serverError}</InlineNotice> : null}

      <form id="register-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <input type="hidden" name="role" value={requestOrganizer ? 'organizer' : 'player'} />
        <input type="hidden" name="requestOrganizer" value={requestOrganizer ? 'true' : 'false'} />

        {/* Player Nickname */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('fullNamePlayer')}
          </Label>
          <div className="relative">
            <User className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fullNameError) setFullNameError('');
              }}
              placeholder={t('fullNamePlayerPlaceholder')}
              className={`pl-10 h-11 rounded-xl bg-background/35 border-border/70 ${
                fullNameError ? 'border-destructive focus-visible:ring-destructive/30' : ''
              }`}
            />
          </div>
          {fullNameError ? (
            <span className="text-xs font-medium text-destructive">{fullNameError}</span>
          ) : (
            <p className="text-[11px] text-muted-foreground leading-normal">
              {t('fullNamePlayerHint')}
            </p>
          )}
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
              name="email"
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
          {emailError ? (
            <span className="text-xs font-medium text-destructive">{emailError}</span>
          ) : (
            <p className="text-[11px] text-muted-foreground leading-normal">
              {t('emailPlayerHint')}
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
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="pl-10 pr-11 h-11 rounded-xl bg-background/35 border-border/70"
            />
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
              <IconButton
                label={showPassword ? t('hidePassword') : t('showPassword')}
                size="sm"
                tooltipSide="left"
                onClick={() => setShowPassword(!showPassword)}
                className="size-8 text-muted-foreground hover:text-foreground hover:bg-muted/30"
              >
                {showPassword ? <EyeOff /> : <Eye />}
              </IconButton>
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
              name="confirmPassword"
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

        {/* Organizer Request Checkbox */}
        <div className="pt-1">
          <CheckboxField
            id="requestOrganizerCheckbox"
            checked={requestOrganizer}
            onCheckedChange={(checked) => {
              const isChecked = checked === true;
              setRequestOrganizer(isChecked);
              if (!isChecked) {
                setVenueNameError('');
                setCityError('');
              }
            }}
            label={t('includeOrganizerRequest')}
            description={t('includeOrganizerRequestHint')}
          />
        </div>

        {/* Callout hint when organizer checkbox is checked */}
        {requestOrganizer ? (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 flex items-start gap-2.5 text-xs text-muted-foreground mt-1 animate-in fade-in-0 duration-200">
            <Building2 className="size-4 text-primary shrink-0 mt-0.5" />
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold text-foreground">{t('organizerSectionTitle')}</span>
              <p className="leading-relaxed">{t('organizerContinueHint')}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 animate-in fade-in-0 duration-200">
            {/* Submit CTA (Player account) */}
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
                  <span>{t('registerAsPlayer')}</span>
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>

            {/* Legal Consent Notice */}
            <p className="text-center text-xs text-muted-foreground/80 leading-relaxed px-1 pt-1">
              {t.rich('termsNotice', {
                terms: (chunks) => (
                  <Link
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline"
                  >
                    {chunks}
                  </Link>
                ),
                privacy: (chunks) => (
                  <Link
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary hover:underline"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          </div>
        )}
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
