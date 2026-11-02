'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import {
  Calendar as CalendarIcon,
  Clock as ClockIcon,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface DateTimePickerProps {
  mode?: 'date' | 'time' | 'datetime';
  value?: string;
  onChange?: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
  name?: string;
  error?: boolean;
  'aria-label'?: string;
}

const WEEKDAY_KEYS = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'] as const;
const TIME_PRESETS = ['17:00', '18:00', '18:30', '19:00', '19:30', '20:00'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseDateTimeValue(value?: string, mode: 'date' | 'time' | 'datetime' = 'datetime') {
  if (!value) return null;
  if (mode === 'time') {
    const [h, m] = value.split(':');
    if (h !== undefined && m !== undefined) {
      return { year: 2026, month: 0, day: 1, hours: parseInt(h, 10) || 0, minutes: parseInt(m, 10) || 0 };
    }
    return null;
  }
  const [datePart, timePart] = value.split('T');
  if (!datePart) return null;
  const [y, m, d] = datePart.split('-').map((v) => parseInt(v, 10));
  if (!y || !m || !d) return null;
  let hours = 18;
  let minutes = 0;
  if (timePart) {
    const [hh, mm] = timePart.split(':').map((v) => parseInt(v, 10));
    if (hh !== undefined) hours = hh;
    if (mm !== undefined) minutes = mm;
  }
  return { year: y, month: m - 1, day: d, hours, minutes };
}

function formatDisplayValue(
  value?: string,
  mode: 'date' | 'time' | 'datetime' = 'datetime'
): string {
  if (!value) return '';
  const parsed = parseDateTimeValue(value, mode);
  if (!parsed) return value;

  const dateObj = new Date(parsed.year, parsed.month, parsed.day, parsed.hours, parsed.minutes);
  if (isNaN(dateObj.getTime())) return value;

  if (mode === 'time') {
    return `${pad2(parsed.hours)}:${pad2(parsed.minutes)}`;
  }

  const dateStr = `${parsed.year}-${pad2(parsed.month + 1)}-${pad2(parsed.day)}`;
  if (mode === 'date') {
    return dateStr;
  }

  return `${dateStr} ${pad2(parsed.hours)}:${pad2(parsed.minutes)}`;
}

export function DateTimePicker({
  mode = 'datetime',
  value = '',
  onChange,
  min,
  max,
  disabled = false,
  placeholder,
  className,
  id,
  name,
  error = false,
  'aria-label': ariaLabel,
}: DateTimePickerProps) {
  const t = useTranslations('Common.dateTimePicker');
  const locale = useLocale();

  const [open, setOpen] = React.useState(false);
  const [isMounted, setIsMounted] = React.useState(false);

  // Responsive mobile detection using standard matchMedia listener
  const isMobile = React.useSyncExternalStore(
    (callback) => {
      const mq = window.matchMedia('(max-width: 639px)');
      mq.addEventListener('change', callback);
      return () => mq.removeEventListener('change', callback);
    },
    () => window.matchMedia('(max-width: 639px)').matches,
    () => false
  );

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  // Lock body scroll and listen for Escape on mobile bottom sheet
  React.useEffect(() => {
    if (!open || !isMobile) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, isMobile]);

  const initialParsed = parseDateTimeValue(value, mode);
  const now = new Date();
  const [viewYear, setViewYear] = React.useState(initialParsed?.year ?? now.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(initialParsed?.month ?? now.getMonth());

  // Selected date components
  const [selectedYear, setSelectedYear] = React.useState<number | null>(initialParsed?.year ?? null);
  const [selectedMonth, setSelectedMonth] = React.useState<number | null>(initialParsed?.month ?? null);
  const [selectedDay, setSelectedDay] = React.useState<number | null>(initialParsed?.day ?? null);
  const [selectedHours, setSelectedHours] = React.useState<number>(initialParsed?.hours ?? 18);
  const [selectedMinutes, setSelectedMinutes] = React.useState<number>(initialParsed?.minutes ?? 0);

  // Sync state if external value changes
  React.useEffect(() => {
    const p = parseDateTimeValue(value, mode);
    if (p) {
      setSelectedYear(p.year);
      setSelectedMonth(p.month);
      setSelectedDay(p.day);
      setSelectedHours(p.hours);
      setSelectedMinutes(p.minutes);
      setViewYear(p.year);
      setViewMonth(p.month);
    } else {
      setSelectedYear(null);
      setSelectedMonth(null);
      setSelectedDay(null);
    }
  }, [value, mode]);

  const emitValue = (y: number, m: number, d: number, hh: number, mm: number) => {
    if (mode === 'date') {
      const formatted = `${y}-${pad2(m + 1)}-${pad2(d)}`;
      onChange?.(formatted);
    } else if (mode === 'time') {
      const formatted = `${pad2(hh)}:${pad2(mm)}`;
      onChange?.(formatted);
    } else {
      const formatted = `${y}-${pad2(m + 1)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}`;
      onChange?.(formatted);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    setSelectedYear(viewYear);
    setSelectedMonth(viewMonth);
    setSelectedDay(day);

    emitValue(viewYear, viewMonth, day, selectedHours, selectedMinutes);

    if (mode === 'date') {
      setOpen(false);
    }
  };

  const handleSelectTime = (hh: number, mm: number) => {
    setSelectedHours(hh);
    setSelectedMinutes(mm);

    const y = selectedYear ?? viewYear;
    const m = selectedMonth ?? viewMonth;
    const d = selectedDay ?? now.getDate();

    setSelectedYear(y);
    setSelectedMonth(m);
    setSelectedDay(d);

    emitValue(y, m, d, hh, mm);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedYear(null);
    setSelectedMonth(null);
    setSelectedDay(null);
    onChange?.('');
  };

  const handleSelectToday = () => {
    const today = new Date();
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedYear(today.getFullYear());
    setSelectedMonth(today.getMonth());
    setSelectedDay(today.getDate());
    emitValue(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      selectedHours,
      selectedMinutes
    );
    if (mode === 'date') setOpen(false);
  };

  const handleSelectTomorrow = () => {
    const tom = new Date();
    tom.setDate(tom.getDate() + 1);
    setViewYear(tom.getFullYear());
    setViewMonth(tom.getMonth());
    setSelectedYear(tom.getFullYear());
    setSelectedMonth(tom.getMonth());
    setSelectedDay(tom.getDate());
    emitValue(
      tom.getFullYear(),
      tom.getMonth(),
      tom.getDate(),
      selectedHours,
      selectedMinutes
    );
    if (mode === 'date') setOpen(false);
  };

  // Build calendar matrix (Monday-indexed)
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // 0 = Mon, 6 = Sun
  const prevMonthDaysCount = new Date(viewYear, viewMonth, 0).getDate();

  const calendarDays: Array<{
    day: number;
    isCurrentMonth: boolean;
    isPrevMonth?: boolean;
    isNextMonth?: boolean;
    isDisabled?: boolean;
  }> = [];

  // Trailing days from prev month
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    calendarDays.push({
      day: prevMonthDaysCount - i,
      isCurrentMonth: false,
      isPrevMonth: true,
    });
  }

  // Days of current month
  for (let i = 1; i <= daysInMonth; i++) {
    const dateStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(i)}`;
    const isBeforeMin = Boolean(min && dateStr < min.split('T')[0]);
    const isAfterMax = Boolean(max && dateStr > max.split('T')[0]);
    calendarDays.push({
      day: i,
      isCurrentMonth: true,
      isDisabled: isBeforeMin || isAfterMax,
    });
  }

  // Leading days of next month to fill grid
  const remaining = (7 - (calendarDays.length % 7)) % 7;
  for (let i = 1; i <= remaining; i++) {
    calendarDays.push({
      day: i,
      isCurrentMonth: false,
      isNextMonth: true,
    });
  }

  const monthLabel = React.useMemo(() => {
    const d = new Date(viewYear, viewMonth, 1);
    const formatted = new Intl.DateTimeFormat(locale === 'pl' ? 'pl-PL' : 'en-US', {
      month: 'long',
      year: 'numeric',
    }).format(d);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }, [viewYear, viewMonth, locale]);

  const defaultPlaceholder =
    mode === 'time'
      ? t('placeholderTime')
      : mode === 'date'
      ? t('placeholderDate')
      : t('placeholderDateTime');
  const displayVal = formatDisplayValue(value, mode);

  // Common trigger button element
  const triggerButton = (
    <button
      type="button"
      id={id}
      name={name}
      disabled={disabled}
      onClick={() => {
        if (!disabled && isMobile) setOpen((prev) => !prev);
      }}
      aria-label={ariaLabel || placeholder || defaultPlaceholder}
      className={cn(
        'flex h-10 w-full items-center justify-between gap-2 rounded-control border border-border/60 bg-field px-3.5 py-2 text-sm text-field-foreground outline-none transition-colors select-none text-left font-mono cursor-pointer',
        'focus:border-foreground/40 focus:ring-1 focus:ring-foreground/15',
        'hover:border-border',
        'disabled:cursor-not-allowed disabled:bg-muted/30 disabled:opacity-60',
        error && 'border-destructive focus:ring-destructive/40',
        className
      )}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1 truncate">
        {mode === 'time' ? (
          <ClockIcon className="size-4 shrink-0 text-muted-foreground" />
        ) : (
          <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
        )}
        <span
          className={cn(
            'truncate',
            displayVal ? 'text-foreground font-semibold' : 'text-muted-foreground'
          )}
        >
          {displayVal || placeholder || defaultPlaceholder}
        </span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {displayVal && !disabled && (
          <span
            role="button"
            tabIndex={0}
            onClick={handleClear}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleClear(e as unknown as React.MouseEvent);
            }}
            className="size-5 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors"
            aria-label={t('clear')}
          >
            <X className="size-3" />
          </span>
        )}
      </div>
    </button>
  );

  // Core Calendar & Time Picker Controls (Shared across Desktop & Mobile)
  const renderPickerContent = () => (
    <>
      {mode !== 'time' && (
        <div className="flex flex-col gap-2.5">
          {/* Header: Month / Year with navigation arrows */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs sm:text-sm font-bold capitalize text-foreground">
              {monthLabel}
            </span>
            <div className="flex items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handlePrevMonth}
                className="size-7 sm:size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/30 border-0 shadow-none cursor-pointer"
                aria-label={t('prevMonth')}
              >
                <ChevronLeft className="size-3.5 sm:size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleNextMonth}
                className="size-7 sm:size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/30 border-0 shadow-none cursor-pointer"
                aria-label={t('nextMonth')}
              >
                <ChevronRight className="size-3.5 sm:size-4" />
              </Button>
            </div>
          </div>

          {/* Quick Chips: Today, Tomorrow */}
          <div className="flex items-center gap-1.5 px-0.5">
            <button
              type="button"
              onClick={handleSelectToday}
              className="h-6 sm:h-6.5 px-2.5 text-[11px] font-semibold rounded-md border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
            >
              {t('today')}
            </button>
            <button
              type="button"
              onClick={handleSelectTomorrow}
              className="h-6 sm:h-6.5 px-2.5 text-[11px] font-semibold rounded-md border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
            >
              {t('tomorrow')}
            </button>
          </div>

          {/* Weekdays header */}
          <div className="grid grid-cols-7 gap-1 text-center font-mono text-[11px] font-bold text-muted-foreground/80 py-0.5">
            {WEEKDAY_KEYS.map((k) => (
              <span key={k}>{t(`weekdays.${k}`)}</span>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((item, idx) => {
              const isSelected =
                item.isCurrentMonth &&
                selectedYear === viewYear &&
                selectedMonth === viewMonth &&
                selectedDay === item.day;

              const isToday =
                item.isCurrentMonth &&
                viewYear === now.getFullYear() &&
                viewMonth === now.getMonth() &&
                item.day === now.getDate();

              if (!item.isCurrentMonth) {
                return (
                  <div
                    key={idx}
                    className="size-8 sm:size-9 flex items-center justify-center font-mono text-xs text-muted-foreground/30 select-none"
                  >
                    {item.day}
                  </div>
                );
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={item.isDisabled}
                  onClick={() => !item.isDisabled && handleSelectDay(item.day)}
                  className={cn(
                    'size-8 sm:size-9 flex items-center justify-center rounded-lg font-mono text-xs transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-primary text-primary-foreground font-bold shadow-xs'
                      : isToday
                      ? 'border border-primary/50 text-foreground font-semibold hover:bg-muted/30'
                      : 'text-foreground hover:bg-muted/30 font-medium',
                    item.isDisabled && 'opacity-30 cursor-not-allowed hover:bg-transparent'
                  )}
                >
                  {item.day}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Time Selector for datetime or time mode */}
      {(mode === 'datetime' || mode === 'time') && (
        <div
          className={cn(
            'flex flex-col gap-2 pt-2.5',
            mode === 'datetime' && 'border-t border-border/40'
          )}
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <ClockIcon className="size-3.5 text-muted-foreground" />
              <span>{t('time')}</span>
            </span>

            {/* Exact time input steppers */}
            <div className="flex items-center gap-1 font-mono text-xs">
              <input
                type="number"
                min={0}
                max={23}
                value={pad2(selectedHours)}
                onChange={(e) => {
                  const h = Math.max(0, Math.min(23, parseInt(e.target.value, 10) || 0));
                  handleSelectTime(h, selectedMinutes);
                }}
                className="w-10 h-7 text-center rounded-md border border-border/60 bg-field text-foreground outline-none font-bold focus:border-foreground/40"
                aria-label={t('hours')}
              />
              <span className="font-bold text-muted-foreground">:</span>
              <input
                type="number"
                min={0}
                max={59}
                step={5}
                value={pad2(selectedMinutes)}
                onChange={(e) => {
                  const m = Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0));
                  handleSelectTime(selectedHours, m);
                }}
                className="w-10 h-7 text-center rounded-md border border-border/60 bg-field text-foreground outline-none font-bold focus:border-foreground/40"
                aria-label={t('minutes')}
              />
            </div>
          </div>

          {/* Quick time pills */}
          <div className="grid grid-cols-3 gap-1 px-0.5">
            {TIME_PRESETS.map((preset) => {
              const [ph, pm] = preset.split(':').map((v) => parseInt(v, 10));
              const isSelected = selectedHours === ph && selectedMinutes === pm;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectTime(ph ?? 0, pm ?? 0)}
                  className={cn(
                    'h-6 sm:h-6.5 text-[11px] font-mono rounded-md border transition-colors cursor-pointer',
                    isSelected
                      ? 'border-primary bg-primary/10 text-primary font-bold'
                      : 'border-border/40 bg-muted/15 text-muted-foreground hover:text-foreground hover:bg-muted/30'
                  )}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer with Done button */}
      <div className="pt-2 border-t border-border/40 flex items-center justify-end">
        <Button
          type="button"
          size="sm"
          onClick={() => setOpen(false)}
          className="h-8 px-4 text-xs font-semibold rounded-lg w-full sm:w-auto justify-center"
        >
          <Check className="size-3.5" />
          <span>{t('done')}</span>
        </Button>
      </div>
    </>
  );

  // 1. Mobile Experience: Slide-up Bottom Sheet (Guaranteed 100% visibility, thumb-friendly, moved completely down)
  if (isMobile) {
    return (
      <>
        {triggerButton}
        {open && isMounted && typeof document !== 'undefined' &&
          createPortal(
            <div className="fixed inset-0 z-[80] flex flex-col justify-end">
              {/* Soft dimmed backdrop */}
              <div
                className="fixed inset-0 bg-black/60 backdrop-blur-[2px] motion-safe:animate-in motion-safe:fade-in-0"
                onClick={() => setOpen(false)}
                aria-hidden="true"
              />

              {/* Bottom Sheet Card */}
              <div
                role="dialog"
                aria-modal="true"
                className="relative z-10 w-full max-w-sm mx-auto rounded-t-2xl border-t border-x border-border/40 bg-popover p-4 shadow-overlay flex flex-col gap-3.5 max-h-[85dvh] overflow-y-auto stylized-scrollbar pb-6 motion-safe:animate-in motion-safe:slide-in-from-bottom-8 duration-200"
              >
                {/* Visual drag handle pill */}
                <div className="w-10 h-1 rounded-full bg-border/60 mx-auto -mt-1 shrink-0" />

                {renderPickerContent()}
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  // 2. Desktop & Tablet Experience: Standard anchored Popover dropdown
  return (
    <Popover open={open} onOpenChange={setOpen} modal={true}>
      <PopoverTrigger asChild>
        {triggerButton}
      </PopoverTrigger>

      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={6}
        collisionPadding={{ top: 20, bottom: 20, left: 12, right: 12 }}
        onPointerDownOutside={() => setOpen(false)}
        className="w-[316px] p-3 flex flex-col gap-3 rounded-surface border border-border/40 bg-popover shadow-overlay select-none"
      >
        {renderPickerContent()}
      </PopoverContent>
    </Popover>
  );
}
