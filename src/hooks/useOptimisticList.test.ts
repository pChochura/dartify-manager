import { describe, it, expect } from 'vitest';
import {
  applyOptimisticRemove,
  applyOptimisticUpdate,
  applyOptimisticAdd,
} from './useOptimisticList';

interface TestItem {
  id: string;
  name: string;
  order: number;
}

describe('useOptimisticList helpers', () => {
  const initial: TestItem[] = [
    { id: '1', name: 'Alpha', order: 1 },
    { id: '2', name: 'Beta', order: 2 },
    { id: '3', name: 'Gamma', order: 3 },
  ];

  const comparator = (a: TestItem, b: TestItem) => a.order - b.order;

  describe('applyOptimisticRemove', () => {
    it('removes the specified item immediately', () => {
      const result = applyOptimisticRemove(initial, '2');
      expect(result).toHaveLength(2);
      expect(result.map((i) => i.id)).toEqual(['1', '3']);
    });

    it('returns the same elements if ID does not exist', () => {
      const result = applyOptimisticRemove(initial, '999');
      expect(result).toHaveLength(3);
    });
  });

  describe('applyOptimisticUpdate', () => {
    it('updates specified fields immediately', () => {
      const result = applyOptimisticUpdate(initial, '2', { name: 'Beta Updated' });
      expect(result.find((i) => i.id === '2')?.name).toBe('Beta Updated');
      expect(result.find((i) => i.id === '1')?.name).toBe('Alpha');
    });

    it('preserves sorting order when comparator is provided', () => {
      const result = applyOptimisticUpdate(initial, '1', { order: 10 }, comparator);
      expect(result.map((i) => i.id)).toEqual(['2', '3', '1']);
    });
  });

  describe('applyOptimisticAdd', () => {
    it('adds an item immediately', () => {
      const newItem: TestItem = { id: '4', name: 'Delta', order: 4 };
      const result = applyOptimisticAdd(initial, newItem);
      expect(result).toHaveLength(4);
      expect(result.find((i) => i.id === '4')).toEqual(newItem);
    });

    it('places the added item in sorted order if comparator is provided', () => {
      const newItem: TestItem = { id: 'new', name: 'Zero', order: 0 };
      const result = applyOptimisticAdd(initial, newItem, comparator);
      expect(result[0].id).toBe('new');
    });
  });
});
