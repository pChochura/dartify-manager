'use client';

import * as React from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { useLocale, useTranslations } from 'next-intl';
import {
  Calendar as CalendarIcon,
  Clock as ClockIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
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

  const handleMonthChange = (newMonth: number) => {
    setViewMonth(newMonth);
    if (selectedDay !== null && selectedYear !== null) {
      const maxDaysInNewMonth = new Date(viewYear, newMonth + 1, 0).getDate();
      const clampedDay = Math.min(selectedDay, maxDaysInNewMonth);
      setSelectedMonth(newMonth);
      setSelectedDay(clampedDay);
      emitValue(viewYear, newMonth, clampedDay, selectedHours, selectedMinutes);
    }
  };

  const handleYearChange = (newYear: number) => {
    setViewYear(newYear);
    if (selectedDay !== null && selectedMonth !== null) {
      const maxDaysInMonth = new Date(newYear, selectedMonth + 1, 0).getDate();
      const clampedDay = Math.min(selectedDay, maxDaysInMonth);
      setSelectedYear(newYear);
      setSelectedDay(clampedDay);
      emitValue(newYear, selectedMonth, clampedDay, selectedHours, selectedMinutes);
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
    e.preventDefault();
    setSelectedYear(null);
    setSelectedMonth(null);
    setSelectedDay(null);
    onChange?.('');
  };

  const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const isTodayDisabled = Boolean(
    (min && todayStr < min.split('T')[0]) || (max && todayStr > max.split('T')[0])
  );

  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowStr = `${tomorrowDate.getFullYear()}-${pad2(tomorrowDate.getMonth() + 1)}-${pad2(tomorrowDate.getDate())}`;
  const isTomorrowDisabled = Boolean(
    (min && tomorrowStr < min.split('T')[0]) || (max && tomorrowStr > max.split('T')[0])
  );

  const handleSelectToday = () => {
    if (isTodayDisabled) return;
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
    if (isTomorrowDisabled) return;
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

  const monthsList = React.useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale === 'pl' ? 'pl-PL' : 'en-US', {
      month: 'long',
    });
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(2024, i, 1);
      const name = formatter.format(d);
      return {
        value: i,
        label: name.charAt(0).toUpperCase() + name.slice(1),
      };
    });
  }, [locale]);

  const yearsList = React.useMemo(() => {
    const currentYear = new Date().getFullYear();
    const minYear = min ? parseDateTimeValue(min, mode)?.year ?? currentYear - 100 : currentYear - 100;
    const maxYear = max ? parseDateTimeValue(max, mode)?.year ?? currentYear + 20 : currentYear + 20;
    const start = Math.min(minYear, viewYear);
    const end = Math.max(maxYear, viewYear);
    const years: number[] = [];
    for (let y = end; y >= start; y--) {
      years.push(y);
    }
    return years;
  }, [min, max, mode, viewYear]);

  const defaultPlaceholder =
    mode === 'time'
      ? t('placeholderTime')
      : mode === 'date'
      ? t('placeholderDate')
      : t('placeholderDateTime');
  const displayVal = formatDisplayValue(value, mode);

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          id={id}
          name={name}
          disabled={disabled}
          aria-expanded={open}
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
                displayVal ? 'text-foreground font-semibold' : 'text-muted-foreground font-sans'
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
                onPointerDown={(e) => {
                  e.stopPropagation();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleClear(e as unknown as React.MouseEvent);
                }}
                className="size-5 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors cursor-pointer"
                aria-label={t('clear')}
              >
                <X className="size-3" />
              </span>
            )}
          </div>
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          side="bottom"
          sideOffset={6}
          avoidCollisions={true}
          collisionPadding={10}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            'z-[80] w-[280px] sm:w-[308px] p-2.5 sm:p-3 flex flex-col gap-2.5 sm:gap-3 rounded-surface border border-border/40 bg-popover text-foreground shadow-overlay select-none touch-pan-y outline-none',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
            'data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2'
          )}
        >
          {mode !== 'time' && (
            <div className="flex flex-col gap-2">
              {/* Header: Month / Year quick selects with arrows */}
              <div className="flex items-center justify-between gap-1.5 px-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="relative">
                    <select
                      value={viewMonth}
                      onChange={(e) => handleMonthChange(parseInt(e.target.value, 10))}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="h-7 pl-2 pr-5 text-xs sm:text-sm font-semibold text-foreground bg-muted/20 hover:bg-muted/40 border border-border/40 hover:border-border/60 rounded-md appearance-none cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors capitalize"
                      aria-label={t('selectMonth')}
                    >
                      {monthsList.map((m) => (
                        <option
                          key={m.value}
                          value={m.value}
                          className="bg-popover text-foreground capitalize"
                        >
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
                  </div>

                  <div className="relative">
                    <select
                      value={viewYear}
                      onChange={(e) => handleYearChange(parseInt(e.target.value, 10))}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="h-7 pl-2 pr-5 text-xs sm:text-sm font-semibold font-mono text-foreground bg-muted/20 hover:bg-muted/40 border border-border/40 hover:border-border/60 rounded-md appearance-none cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-primary/40 transition-colors"
                      aria-label={t('selectYear')}
                    >
                      {yearsList.map((y) => (
                        <option key={y} value={y} className="bg-popover text-foreground font-mono">
                          {y}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handlePrevMonth}
                    className="size-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/30 border-0 shadow-none cursor-pointer"
                    aria-label={t('prevMonth')}
                  >
                    <ChevronLeft className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleNextMonth}
                    className="size-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/30 border-0 shadow-none cursor-pointer"
                    aria-label={t('nextMonth')}
                  >
                    <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>

              {/* Quick Chips: Today, Tomorrow */}
              <div className="flex items-center gap-1.5 px-0.5">
                <button
                  type="button"
                  disabled={isTodayDisabled}
                  onClick={handleSelectToday}
                  className={cn(
                    'h-6 px-2.5 text-[11px] font-semibold rounded-md border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer',
                    isTodayDisabled &&
                      'opacity-40 cursor-not-allowed hover:bg-muted/20 hover:text-muted-foreground'
                  )}
                >
                  {t('today')}
                </button>
                <button
                  type="button"
                  disabled={isTomorrowDisabled}
                  onClick={handleSelectTomorrow}
                  className={cn(
                    'h-6 px-2.5 text-[11px] font-semibold rounded-md border border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer',
                    isTomorrowDisabled &&
                      'opacity-40 cursor-not-allowed hover:bg-muted/20 hover:text-muted-foreground'
                  )}
                >
                  {t('tomorrow')}
                </button>
              </div>

              {/* Weekdays header */}
              <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px] sm:text-[11px] font-bold text-muted-foreground/80 py-0.5">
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
                        className="size-7.5 sm:size-8 flex items-center justify-center font-mono text-[11px] sm:text-xs text-muted-foreground/30 select-none"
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
                        'size-7.5 sm:size-8 flex items-center justify-center rounded-lg font-mono text-[11px] sm:text-xs transition-colors cursor-pointer',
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
                'flex flex-col gap-2 pt-2',
                mode === 'datetime' && 'border-t border-border/40'
              )}
            >
              <div className="flex items-center justify-between px-0.5">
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
                    className="w-9 h-6.5 text-center rounded-md border border-border/60 bg-field text-foreground outline-none font-bold focus:border-foreground/40 text-xs"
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
                    className="w-9 h-6.5 text-center rounded-md border border-border/60 bg-field text-foreground outline-none font-bold focus:border-foreground/40 text-xs"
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
                        'h-6 text-[11px] font-mono rounded-md border transition-colors cursor-pointer',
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
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
