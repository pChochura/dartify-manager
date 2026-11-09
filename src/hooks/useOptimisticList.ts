'use client';

import { useState, useTransition, useCallback } from 'react';

export interface Identifiable {
  id: string;
}

export function applyOptimisticRemove<T extends Identifiable>(items: T[], id: string): T[] {
  return items.filter((it) => it.id !== id);
}

export function applyOptimisticUpdate<T extends Identifiable>(
  items: T[],
  id: string,
  patch: Partial<T>,
  comparator?: (a: T, b: T) => number
): T[] {
  const next = items.map((it) => (it.id === id ? { ...it, ...patch } : it));
  return comparator ? next.sort(comparator) : next;
}

export function applyOptimisticAdd<T extends Identifiable>(
  items: T[],
  newItem: T,
  comparator?: (a: T, b: T) => number
): T[] {
  const next = [...items, newItem];
  return comparator ? next.sort(comparator) : next;
}

export function useOptimisticList<T extends Identifiable>(
  initialItems: T[],
  comparator?: (a: T, b: T) => number
) {
  const [items, setItems] = useState<T[]>(() =>
    comparator ? [...initialItems].sort(comparator) : initialItems
  );
  const [isPending, startTransition] = useTransition();

  const removeItem = useCallback(
    async (
      id: string,
      action: () => Promise<{ error?: string; success?: boolean } | void>,
      onError?: (errorMessage: string) => void
    ) => {
      const itemToRemove = items.find((it) => it.id === id);
      if (!itemToRemove) return;

      const previous = [...items];
      setItems((curr) => applyOptimisticRemove(curr, id));

      startTransition(async () => {
        try {
          const res = await action();
          if (res && 'error' in res && res.error) {
            setItems(previous);
            onError?.(res.error);
          }
        } catch (err: unknown) {
          setItems(previous);
          const msg = err instanceof Error ? err.message : 'Action failed';
          onError?.(msg);
        }
      });
    },
    [items]
  );

  const updateItem = useCallback(
    async (
      id: string,
      patch: Partial<T>,
      action: () => Promise<{ error?: string; success?: boolean } | void>,
      onError?: (errorMessage: string) => void
    ) => {
      const itemToUpdate = items.find((it) => it.id === id);
      if (!itemToUpdate) return;

      const previous = [...items];
      setItems((curr) => applyOptimisticUpdate(curr, id, patch, comparator));

      startTransition(async () => {
        try {
          const res = await action();
          if (res && 'error' in res && res.error) {
            setItems(previous);
            onError?.(res.error);
          }
        } catch (err: unknown) {
          setItems(previous);
          const msg = err instanceof Error ? err.message : 'Update failed';
          onError?.(msg);
        }
      });
    },
    [items, comparator]
  );

  const addItem = useCallback(
    async (
      optimisticItem: T,
      action: () => Promise<{ error?: string; success?: boolean; id?: string } | void>,
      onError?: (errorMessage: string) => void
    ) => {
      const tempId = optimisticItem.id;
      const previous = [...items];

      setItems((curr) => applyOptimisticAdd(curr, optimisticItem, comparator));

      startTransition(async () => {
        try {
          const res = await action();
          if (res && 'error' in res && res.error) {
            setItems(previous);
            onError?.(res.error);
          } else if (res && 'id' in res && res.id && res.id !== tempId) {
            setItems((curr) =>
              curr.map((it) => (it.id === tempId ? { ...it, id: res.id! } : it))
            );
          }
        } catch (err: unknown) {
          setItems(previous);
          const msg = err instanceof Error ? err.message : 'Failed to add item';
          onError?.(msg);
        }
      });
    },
    [items, comparator]
  );

  return {
    items,
    setItems,
    removeItem,
    updateItem,
    addItem,
    isPending,
  };
}
