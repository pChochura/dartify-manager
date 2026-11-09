import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { Button, buttonVariants } from './button';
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

    it('renders Button asChild correctly with a single child element without Slot errors', () => {
      const html = renderToString(
        React.createElement(Button, { asChild: true }, React.createElement('a', { href: '/test' }, 'Click me'))
      );
      expect(html).toContain('href="/test"');
      expect(html).toContain('Click me');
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

      expect(dialogFile).toContain('bg-muted/10');
      expect(dialogFile).toContain('bg-overlay-body');
      expect(dialogFile).toContain('shadow-overlay');
      expect(dialogFile).toContain('rounded-surface');
      expect(dialogFile).toContain('onOpenAutoFocus');
    });

    it('uses unified field surface, high-contrast foreground, and neutral focus in text fields', async () => {
      const fs = await import('fs');
      const path = await import('path');
      const inputFile = fs.readFileSync(path.resolve(__dirname, 'input.tsx'), 'utf8');
      const textareaFile = fs.readFileSync(path.resolve(__dirname, 'textarea.tsx'), 'utf8');

      for (const file of [inputFile, textareaFile]) {
        expect(file).toContain('bg-field');
        expect(file).toContain('text-field-foreground');
        expect(file).toContain('rounded-control');
        expect(file).toContain('focus:border-foreground/40');
        expect(file).not.toContain('focus:border-primary');
        expect(file).toContain('aria-[invalid=true]:border-destructive');
      }
    });

    it('uses unified field surface, control radius, and high contrast in Counter primitive', async () => {
      const fs = await import('fs');
      const path = await import('path');
      const counterFile = fs.readFileSync(path.resolve(__dirname, 'counter.tsx'), 'utf8');

      expect(counterFile).toContain('bg-field');
      expect(counterFile).toContain('rounded-control');
      expect(counterFile).toContain('text-field-foreground');
    });

    it('uses control radius and generous multi-line padding in SegmentedControl and Button', async () => {
      const fs = await import('fs');
      const path = await import('path');
      const buttonFile = fs.readFileSync(path.resolve(__dirname, 'button.tsx'), 'utf8');
      const segmentedFile = fs.readFileSync(path.resolve(__dirname, 'segmented-control.tsx'), 'utf8');
      const tabsFile = fs.readFileSync(path.resolve(__dirname, 'tabs.tsx'), 'utf8');

      expect(buttonFile).toContain('rounded-control');
      expect(segmentedFile).toContain('rounded-control');
      expect(segmentedFile).toContain('min-h-9');
      expect(tabsFile).toContain('rounded-control');
      expect(tabsFile).toContain('rounded-md'); // TabsBadge count pill to square
    });

    it('uses custom Radix primitives with soft shadow and field styling in Select', async () => {
      const fs = await import('fs');
      const path = await import('path');
      const selectFile = fs.readFileSync(path.resolve(__dirname, 'select.tsx'), 'utf8');

      expect(selectFile).toContain('bg-field');
      expect(selectFile).toContain('rounded-control');
      expect(selectFile).toContain('shadow-popover');
      expect(selectFile).toContain('SelectTrigger');
      expect(selectFile).toContain('SelectContent');
      expect(selectFile).toContain('SelectItem');
      expect(selectFile).toContain('z-[70]');
    });

    it('defines smooth micro-animation tokens and reduced-motion guard in globals.css and tailwind config', async () => {
      const fs = await import('fs');
      const path = await import('path');
      const globalsCss = fs.readFileSync(path.resolve(__dirname, '../../app/globals.css'), 'utf8');
      const tailwindConfig = fs.readFileSync(path.resolve(__dirname, '../../../tailwind.config.ts'), 'utf8');

      expect(globalsCss).toContain('prefers-reduced-motion');
      expect(tailwindConfig).toContain('banner-expand');
      expect(tailwindConfig).toContain('celebration-ring');
      expect(tailwindConfig).toContain('particle-burst');
      expect(tailwindConfig).toContain('checkmark-pop');
    });
  });
});
