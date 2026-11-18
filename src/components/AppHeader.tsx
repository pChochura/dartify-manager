'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
  ArrowLeft,
  LayoutDashboard,
  User,
  Tv,
  QrCode,
  Smartphone,
  Target,
  Menu,
  X,
  LogOut,
  Settings,
  Shield,
  Building2,
} from '@/components/icons';
import { signOutAction } from '@/app/auth/actions';
import { subscribeToClientAuth } from '@/lib/supabase/realtime';
import { DartifyLogo } from '@/components/DartifyLogo';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { TooltipGuide } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useDismissOnBack } from '@/hooks/useDismissOnBack';
import { useUserAccess } from '@/hooks/useUserAccess';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { lockPageScroll } from '@/lib/browser/scroll-lock';

export function BrandLink({
  href = '/',
  label = 'Dartify',
  className,
}: {
  href?: string;
  label?: string;
  className?: string;
  icon?: ReactNode; // Kept for backward compatibility but unified logo is always rendered
}) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex min-w-0 items-center gap-2.5 font-bold tracking-tight text-foreground hover:opacity-90 transition-opacity',
        className
      )}
    >
      <DartifyLogo size={32} />
      <span className="truncate text-base sm:text-lg font-black tracking-tight">{label}</span>
    </Link>
  );
}

export interface AppHeaderProps {
  children?: ReactNode;
  brand?: ReactNode;
  context?: ReactNode;
  backHref?: string;
  backLabel?: string;
  onBack?: () => void;
  useHistoryBack?: boolean;
  showPlayerNav?: boolean;
  showHubNav?: boolean;
  hideNavLinks?: boolean; // Kept for backward compatibility
  hideLanguageSwitcher?: boolean;
  hideNotifications?: boolean;
  hideMenu?: boolean;
  isAuthenticated?: boolean;
  user?: { email?: string | null; avatarUrl?: string | null } | null;
  className?: string;
  isOrganizer?: boolean;
  isAdmin?: boolean;
  fullWidth?: boolean;
}

export function AppHeader({
  children,
  brand,
  context,
  backHref,
  backLabel,
  onBack,
  useHistoryBack = false,
  showPlayerNav = true,
  showHubNav,
  hideLanguageSwitcher = false,
  hideNotifications = false,
  hideMenu = false,
  isAuthenticated = false,
  user,
  className,
  isOrganizer: isOrganizerProp,
  isAdmin: isAdminProp,
  fullWidth = false,
}: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const tNav = useTranslations('Nav');
  const tCommon = useTranslations('Common');
  const [mobileOpen, setMobileOpen] = useState(false);

  const shouldShowHub = showHubNav ?? true;

  // Close overlay on back button / swipe gesture
  useDismissOnBack({
    isOpen: mobileOpen,
    onDismiss: () => setMobileOpen(false),
  });

  // Close overlay on route transition
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Handle ESC key and scroll lock
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const unlockScroll = lockPageScroll();
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unlockScroll();
    };
  }, [mobileOpen]);

  // Keep auth state reactive across all pages so Logout is always available when user is logged in
  const [clientIsAuthenticated, setClientIsAuthenticated] = useState(false);

  useEffect(() => {
    if (isAuthenticated || Boolean(user)) {
      setClientIsAuthenticated(true);
      return;
    }
    // Check if dartify_session_token cookie exists for immediate sync
    if (typeof document !== 'undefined' && document.cookie.includes('dartify_session_token')) {
      setClientIsAuthenticated(true);
    }
    return subscribeToClientAuth((isAuth) => {
      setClientIsAuthenticated(isAuth);
    });
  }, [isAuthenticated, user]);

  // User Access State: provides persistent, reactive organizer and admin privileges across all pages
  const userAccess = useUserAccess({
    initialIsOrganizer: isOrganizerProp,
    initialIsAdmin: isAdminProp,
    initialIsAuthenticated: isAuthenticated || Boolean(user),
  });

  const isOrganizerUser = isOrganizerProp ?? (userAccess.isOrganizer || pathname.startsWith('/dashboard'));
  const isAdminUser = isAdminProp ?? (userAccess.isAdmin || pathname.startsWith('/admin'));
  const isLoggedIn = isAuthenticated || Boolean(user) || userAccess.isLoggedIn || clientIsAuthenticated;

  const managementItems = [
    ...(isAdminUser
      ? [
          {
            href: '/admin',
            label: tNav('adminConsole'),
            icon: Shield,
            isActive: pathname.startsWith('/admin'),
          },
        ]
      : []),
    ...(isOrganizerUser
      ? [
          {
            href: '/dashboard',
            label: tNav('organizerConsole'),
            icon: LayoutDashboard,
            isActive: pathname.startsWith('/dashboard'),
          },
        ]
      : []),
  ];

  const quickActions = [
    {
      href: '/play',
      label: tNav('play'),
      icon: Target,
      isActive: pathname === '/play' || pathname.startsWith('/play/'),
    },
    {
      href: '/join',
      label: tNav('joinTournament'),
      icon: QrCode,
      isActive: pathname === '/join' || pathname.startsWith('/join/'),
    },
    {
      href: '/scorer',
      label: tNav('scorer'),
      icon: Smartphone,
      isActive: pathname === '/scorer',
    },
    {
      href: '/tv',
      label: tNav('dartifyTv'),
      icon: Tv,
      isActive: pathname === '/tv' || pathname.startsWith('/tv/'),
    },
  ];

  const mainNavItems = [
    {
      href: '/hub',
      label: tNav('hub'),
      icon: LayoutDashboard,
      isActive: pathname === '/hub',
    },
    ...(isLoggedIn
      ? [
          {
            href: '/player',
            label: tNav('playerDashboard'),
            icon: User,
            isActive: pathname === '/player',
          },
        ]
      : []),
    {
      href: '/leagues',
      label: tNav('leagues'),
      icon: Shield,
      isActive: pathname === '/leagues' || pathname.startsWith('/leagues/'),
    },
    {
      href: '/clubs',
      label: tNav('clubs'),
      icon: Building2,
      isActive: pathname === '/clubs' || pathname.startsWith('/clubs/'),
    },
  ];

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-xl pt-safe',
          className
        )}
      >
        <div className={cn(
          "mx-auto flex h-14 sm:h-16 w-full items-center justify-between gap-3 px-4 sm:px-6",
          fullWidth ? "max-w-none" : "max-w-6xl"
        )}>
          {/* Left section: Optional Contextual Back Button + Brand Logo + Context */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {(backHref || onBack || useHistoryBack) && (
              <TooltipGuide content={backLabel ?? tCommon('back')}>
                {onBack || useHistoryBack ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      if (onBack) {
                        onBack();
                      } else if (typeof window !== 'undefined' && window.history.length > 1) {
                        router.back();
                      } else {
                        router.push(backHref ?? '/');
                      }
                    }}
                    className="h-9 w-9 rounded-xl shrink-0 -ml-1 text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
                    aria-label={backLabel ?? tCommon('back')}
                  >
                    <ArrowLeft className="size-4 rtl:-scale-x-100" />
                  </Button>
                ) : (
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-xl shrink-0 -ml-1 text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
                    aria-label={backLabel ?? tCommon('back')}
                  >
                    <Link href={backHref!}>
                      <ArrowLeft className="size-4 rtl:-scale-x-100" />
                    </Link>
                  </Button>
                )}
              </TooltipGuide>
            )}

            {brand ?? <BrandLink />}

            {context && (
              <>
                <div className="h-4 w-px bg-border/60 mx-0.5 sm:mx-1 hidden sm:block shrink-0" />
                <div className="hidden sm:flex items-center min-w-0 max-w-[200px] lg:max-w-xs truncate text-xs sm:text-sm font-semibold text-muted-foreground">
                  {context}
                </div>
              </>
            )}
          </div>

          {/* Right section: Standard Hub Navigation + Notifications + Menu Trigger (styled identically across the app) */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Custom page-specific actions/children (all standardized to h-9, max 1-2) */}
            {children ? <div className="flex items-center gap-2">{children}</div> : null}

            {/* Standard Hub Launchpad button (Always displayed across all screens) */}
            {shouldShowHub && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className={cn(
                  'h-9 rounded-xl border-border/60 bg-card/30 hover:bg-card/70 shadow-xs px-2.5 sm:px-3 text-xs font-semibold gap-1.5 transition-colors shrink-0',
                  pathname === '/hub' && 'bg-muted/40 text-foreground border-border/80'
                )}
              >
                <Link href="/hub">
                  <LayoutDashboard className="size-3.5 text-primary" />
                  <span className="hidden sm:inline">{tNav('hub')}</span>
                </Link>
              </Button>
            )}

            {/* Notification Hub Bell (Height = h-9 w-9, available across the whole app) */}
            {!hideNotifications && <NotificationBell />}

            {/* Menu Button (Always visible on all screens and for all users) */}
            {!hideMenu && (
              <TooltipGuide content={tNav('openMenu')}>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setMobileOpen(true)}
                  className="h-9 w-9 rounded-xl border-border/60 bg-card/30 hover:bg-card/70 shadow-xs shrink-0"
                  aria-label={tNav('openMenu')}
                >
                  <Menu className="size-4" />
                </Button>
              </TooltipGuide>
            )}
          </div>
        </div>
      </header>

      {/* Navigation Overlay Menu (All Screen Sizes) */}
      {mobileOpen && !hideMenu && (
        <div className="fixed inset-0 z-50 isolate">
          {/* Backdrop Blur */}
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-md transition-opacity animate-in fade-in-0 duration-150 transform-gpu"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />

          {/* Sliding Dialog Sheet */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tNav('navigation')}
            className="fixed inset-x-3 sm:inset-x-auto sm:right-6 top-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:w-[380px] max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain rounded-3xl border border-border/60 bg-card/95 p-4 sm:p-5 shadow-2xl backdrop-blur-2xl flex flex-col gap-3 animate-in fade-in-0 zoom-in-95 duration-150 z-50 transform-gpu stylized-scrollbar"
          >
            {/* Header: Logo, Context & Close Button */}
            <div className="flex items-center justify-between pb-3 border-b border-border/40">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLink />
                {context && (
                  <span className="text-xs px-2 py-0.5 rounded-lg bg-muted/40 border border-border/50 text-muted-foreground font-mono truncate max-w-[140px]">
                    {context}
                  </span>
                )}
              </div>
              <IconButton
                label={tNav('closeMenu')}
                variant="ghost"
                size="default"
                onClick={() => setMobileOpen(false)}
                className="size-9 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/30 shrink-0"
              >
                <X className="size-4" />
              </IconButton>
            </div>

            {/* Top Management Section: Organizer & Admin (when authorized) */}
            {managementItems.length > 0 && (
              <div className="flex flex-col gap-1.5 pb-2.5 border-b border-border/40">
                {managementItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex items-center gap-2.5 px-3 h-10 rounded-xl border text-xs font-semibold transition-all active:scale-[0.98]',
                        item.isActive
                          ? 'bg-primary/10 border-primary/30 text-primary font-bold'
                          : 'bg-primary/5 hover:bg-primary/10 border-primary/20 text-foreground'
                      )}
                    >
                      <Icon className="size-4 shrink-0 text-primary" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Quick Actions (2x2 Grid) */}
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 px-3 h-11 rounded-xl border text-xs font-semibold transition-all active:scale-[0.98]',
                      item.isActive
                        ? 'bg-primary/10 border-primary/30 text-primary font-bold'
                        : 'bg-muted/20 hover:bg-muted/35 border-border/40 text-foreground'
                    )}
                  >
                    <Icon
                      className={cn(
                        'size-4 shrink-0',
                        item.isActive ? 'text-primary' : 'text-muted-foreground'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Main Navigation (Unboxed Clean Rows) */}
            <div className="flex flex-col gap-0.5 pt-1 border-t border-border/40">
              {mainNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 px-3 h-9 rounded-xl text-xs font-semibold transition-colors',
                      item.isActive
                        ? 'bg-primary/10 text-primary font-bold border border-primary/20'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/30'
                    )}
                  >
                    <Icon
                      className={cn(
                        'size-4 shrink-0',
                        item.isActive ? 'text-primary' : 'text-muted-foreground/70'
                      )}
                    />
                    <span className="truncate flex-1">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Footer: Settings, Auth & Theme/Language in a Clean Structured Footer */}
            <div className="border-t border-border/40 pt-3 flex flex-col gap-2.5 mt-auto">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className={cn(
                    'h-9 rounded-xl border-border/60 text-xs font-semibold gap-2 justify-center transition-colors',
                    pathname === '/settings'
                      ? 'bg-primary/10 text-primary border-primary/30 font-bold'
                      : 'bg-muted/20 hover:bg-muted/40 text-foreground'
                  )}
                  onClick={() => setMobileOpen(false)}
                >
                  <Link href="/settings">
                    <Settings className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{tNav('settings')}</span>
                  </Link>
                </Button>

                {isLoggedIn ? (
                  <form action={signOutAction} className="w-full">
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      className="h-9 w-full rounded-xl border-border/60 bg-muted/20 hover:bg-destructive/10 hover:border-destructive/30 hover:text-destructive text-xs font-semibold gap-2 justify-center text-destructive transition-colors"
                    >
                      <LogOut className="size-4 shrink-0" />
                      <span className="truncate">{tNav('signOut')}</span>
                    </Button>
                  </form>
                ) : (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="h-9 rounded-xl border-border/60 bg-muted/20 hover:bg-primary/10 hover:border-primary/30 text-xs font-semibold gap-2 justify-center text-primary transition-colors"
                    onClick={() => setMobileOpen(false)}
                  >
                    <Link href="/auth/login">
                      <User className="size-4 shrink-0" />
                      <span className="truncate">{tNav('signIn')}</span>
                    </Link>
                  </Button>
                )}
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <div className="flex items-center gap-2">
                  <ThemeToggle />
                  <span className="text-xs font-semibold text-muted-foreground">
                    {tCommon('theme')}
                  </span>
                </div>
                {!hideLanguageSwitcher && <LanguageSwitcher />}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
