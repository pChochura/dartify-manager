import { describe, it, expect } from 'vitest';
import { buttonVariants } from './button';
import { badgeVariants } from './badge';
import { getTournamentStatusTone } from '../StatusBadge';

describe('Design System Foundation Contracts', () => {
  describe('Button Variants & Standard Heights', () => {
    it('provides standard height classes for sm (32px), default (36px), and touch/lg (44px)', () => {
      const defaultButton = buttonVariants({ variant: 'default', size: 'default' });
      expect(defaultButton).toContain('h-9');
      expect(defaultButton).toContain('bg-primary-solid');
      expect(defaultButton).toContain('text-primary-foreground');

      const smButton = buttonVariants({ variant: 'default', size: 'sm' });
      expect(smButton).toContain('h-8');

      const lgButton = buttonVariants({ variant: 'default', size: 'lg' });
      expect(lgButton).toContain('h-11');

      const touchButton = buttonVariants({ variant: 'default', size: 'touch' });
      expect(touchButton).toContain('h-11');

      const displayButton = buttonVariants({ variant: 'default', size: 'display' });
      expect(displayButton).toContain('h-14');
    });

    it('ensures secondary (outline) uses card/border tokens and tertiary (ghost) is text-only', () => {
      const outlineButton = buttonVariants({ variant: 'outline' });
      expect(outlineButton).toContain('border');
      expect(outlineButton).toContain('bg-card');

      const ghostButton = buttonVariants({ variant: 'ghost' });
      expect(ghostButton).toContain('text-muted-foreground');
      expect(ghostButton).not.toContain('bg-primary');
    });
  });

  describe('Badge & StatusBadge Tones', () => {
    it('uses non-solid AA contrast classes for badge variants', () => {
      const outlineBadge = badgeVariants({ variant: 'outline' });
      expect(outlineBadge).toContain('text-foreground');
      expect(outlineBadge).not.toContain('text-primary-foreground');

      const brandBadge = badgeVariants({ variant: 'brand' });
      expect(brandBadge).toContain('border-primary/60');
      expect(brandBadge).toContain('text-foreground');
    });

    it('maps tournament statuses cleanly to the 3 canonical tones', () => {
      expect(getTournamentStatusTone('in_progress')).toBe('brand');
      expect(getTournamentStatusTone('open')).toBe('neutral');
      expect(getTournamentStatusTone('completed')).toBe('neutral');
      expect(getTournamentStatusTone('cancelled')).toBe('danger');
    });
  });

  describe('Surface, Radius & Shadow Primitives Contract', () => {
    it('defines surface, radius, and soft shadow CSS variables in globals.css', async () => {
      const fs = await import('fs');
      const path = await import('path');
      const cssPath = path.resolve(__dirname, '../../app/globals.css');
      const cssContent = fs.readFileSync(cssPath, 'utf8');

      // Tokens required by the overlay & component unification
      expect(cssContent).toContain('--surface-field:');
      expect(cssContent).toContain('--surface-field-foreground:');
      expect(cssContent).toContain('--surface-overlay-chrome:');
      expect(cssContent).toContain('--surface-overlay-body:');
      expect(cssContent).toContain('--shadow-overlay:');
      expect(cssContent).toContain('--shadow-popover:');
      expect(cssContent).toContain('--radius-control:');
      expect(cssContent).toContain('--radius-surface:');
    });

    it('uses overlay surface tokens, soft shadows, and rounded-surface in dialog primitives', async () => {
      const fs = await import('fs');
      const path = await import('path');
      const dialogFile = fs.readFileSync(path.resolve(__dirname, 'dialog.tsx'), 'utf8');

      expect(dialogFile).toContain('bg-overlay-chrome');
      expect(dialogFile).toContain('bg-overlay-body');
      expect(dialogFile).toContain('shadow-overlay');
      expect(dialogFile).toContain('rounded-surface');
      expect(dialogFile).toContain('onOpenAutoFocus');
    });
  });
});
