'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Globe, Lock } from '@/components/icons';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { updateTournamentVisibilityAction } from '@/app/dashboard/tournaments/actions';

interface TournamentVisibilityControlProps {
  tournamentId: string;
  isPrivate: boolean;
  onChange?: (isPrivate: boolean) => void;
}

export function TournamentVisibilityControl({
  tournamentId,
  isPrivate,
  onChange,
}: TournamentVisibilityControlProps) {
  const t = useTranslations('Tournament');
  const router = useRouter();
  const [value, setValue] = useState(isPrivate);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleChange = (next: boolean) => {
    if (next === value) return;
    const previous = value;
    setValue(next);
    setError(null);
    startTransition(async () => {
      const res = await updateTournamentVisibilityAction(tournamentId, next);
      if (!res.success) {
        setValue(previous);
        setError(res.error ?? t('visibilityUpdateFailed'));
        return;
      }
      onChange?.(next);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col items-stretch sm:items-end gap-1.5 min-w-0">
      <SegmentedControl<boolean>
        value={value}
        onChange={handleChange}
        disabled={isPending}
        size="sm"
        columns={2}
        className="w-full sm:w-56"
        options={[
          { value: false, label: t('visibilityPublic'), icon: Globe },
          { value: true, label: t('visibilityPrivate'), icon: Lock },
        ]}
        ariaLabel={t('visibilityLabel')}
      />
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
