#!/usr/bin/env node

/**
 * Dartify UI & Component Consistency Auditor
 *
 * Scans src/app, src/features, and src/components to ensure 100% cohesion:
 * 1. Action-to-Component Mapping (No raw HTML buttons, native selects, or checkboxes bypassing UI primitives).
 * 2. Overlays & Modals (Ad-hoc fixed overlays must use <Dialog>).
 * 3. Design Tokens (No arbitrary hex classes, strict dark-first semantic tokens).
 * 4. Tab & Filter Hierarchy (No solid bg-primary on selection tabs/filters).
 * 5. Divider & Wrapping Hygiene (No divide-x with flex-wrap or multi-row divide-y grids).
 * 6. Interactive Action Clearance (shrink-0 clearance on icon action buttons).
 * 7. Feedback & Notice Consistency (Using <InlineNotice> instead of custom alert boxes).
 * 8. Top Bar Navigation (Sub-pages must pass backHref to <AppHeader>).
 * 9. Controls & Switches (No raw role="switch" buttons; use <Checkbox> or <SegmentedControl>).
 * 10. Dialog footer structure (No custom layout overrides on <DialogFooter>).
 * 11. Deprecated button variants (Migration to default/outline/ghost).
 * 12. Native selects (Must use <Select> from "@/components/ui/select").
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// .agents/skills/component-consistency-audit/scripts -> 4 levels up to workspace root
const projectRoot = path.resolve(__dirname, '../../../..');

const TARGET_DIRS = ['src/app', 'src/features', 'src/components'];
const EXCLUDED_PATHS = [
  'src/components/ui', // UI primitives define the base elements
  'src/components/icons',
  'src/components/LandingIllustrations.tsx', // SVG illustration assets
  'src/components/AppBackgroundAtmosphere.tsx', // Canvas background ambiance
];

function scanDirectory(dirPath, fileList = []) {
  if (!fs.existsSync(dirPath)) return fileList;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const relPath = path.relative(projectRoot, fullPath);

    if (EXCLUDED_PATHS.some((exc) => relPath.startsWith(exc) || relPath === exc)) {
      continue;
    }

    if (entry.isDirectory()) {
      scanDirectory(fullPath, fileList);
    } else if (['.tsx', '.jsx', '.ts'].includes(path.extname(entry.name))) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

function findLineNumber(content, charIndex) {
  const prefix = content.slice(0, charIndex);
  return prefix.split('\n').length;
}

function runAudit() {
  console.log('\n🔍 Running Dartify UI & Component Consistency Audit...');
  console.log(`📂 Workspace Root: ${projectRoot}\n`);

  let allFiles = [];
  for (const target of TARGET_DIRS) {
    const absTarget = path.join(projectRoot, target);
    scanDirectory(absTarget, allFiles);
  }

  const results = [];
  let errorCount = 0;
  let warningCount = 0;

  for (const filePath of allFiles) {
    const relPath = path.relative(projectRoot, filePath);
    const content = fs.readFileSync(filePath, 'utf-8');
    const ext = path.extname(filePath);
    const lines = content.split('\n');

    // 1. Raw <button> check (case-sensitive)
    if (ext === '.tsx' || ext === '.jsx') {
      const rawButtonRegex = /<button(\s+[^>]*>|>)/g;
      let match;
      while ((match = rawButtonRegex.exec(content)) !== null) {
        const lineNum = findLineNumber(content, match.index);
        const line = lines[lineNum - 1].trim();
        if (line.startsWith('//') || line.startsWith('*')) continue;

        errorCount++;
        results.push({
          ruleId: 'RAW_BUTTON',
          title: 'Raw <button> tag used instead of <Button>',
          severity: 'error',
          description: 'Use <Button> from "@/components/ui/button", <IconButton>, <DialogClose>, or <SegmentedControl> for consistent states and active tap feedback.',
          filePath: relPath,
          lineNum,
          snippet: line,
        });
      }
    }

    // 2. Raw <input type="checkbox"> check
    if (ext === '.tsx' || ext === '.jsx') {
      const rawCheckboxRegex = /<input\b([^>]*type=["']checkbox["'][^>]*>)/gis;
      let match;
      while ((match = rawCheckboxRegex.exec(content)) !== null) {
        const lineNum = findLineNumber(content, match.index);
        const line = lines[lineNum - 1].trim();
        if (line.startsWith('//') || line.startsWith('*')) continue;

        errorCount++;
        results.push({
          ruleId: 'RAW_CHECKBOX',
          title: 'Raw <input type="checkbox"> used instead of <Checkbox>',
          severity: 'error',
          description: 'Use <Checkbox> from "@/components/ui/checkbox" to ensure circular rounded-full dark-first styling and accessible states.',
          filePath: relPath,
          lineNum,
          snippet: line,
        });
      }
    }

    // 3. Custom button role="switch" check (should use Checkbox)
    if (ext === '.tsx' || ext === '.jsx') {
      const switchRegex = /role=["']switch["']/g;
      let match;
      while ((match = switchRegex.exec(content)) !== null) {
        const lineNum = findLineNumber(content, match.index);
        const line = lines[lineNum - 1].trim();
        if (line.startsWith('//') || line.startsWith('*')) continue;

        errorCount++;
        results.push({
          ruleId: 'CUSTOM_ROLE_SWITCH',
          title: 'Custom role="switch" button used instead of <Checkbox>',
          severity: 'error',
          description: 'Use <Checkbox className="rounded-full size-5"> from "@/components/ui/checkbox" for toggle settings instead of custom slider buttons.',
          filePath: relPath,
          lineNum,
          snippet: line,
        });
      }
    }

    // 4. Native <select> tag check
    if (ext === '.tsx' || ext === '.jsx') {
      const nativeSelectRegex = /<select(\s+[^>]*>|>)/g;
      let selectMatch;
      while ((selectMatch = nativeSelectRegex.exec(content)) !== null) {
        const lineNum = findLineNumber(content, selectMatch.index);
        const line = lines[lineNum - 1].trim();
        if (line.startsWith('//') || line.startsWith('*')) continue;

        warningCount++;
        results.push({
          ruleId: 'NATIVE_SELECT',
          title: 'Native <select> used instead of <Select>',
          severity: 'warning',
          description: 'Use <Select> from "@/components/ui/select" to ensure standard border, focus ring, and bare chevron styling.',
          filePath: relPath,
          lineNum,
          snippet: line,
        });
      }
    }

    // 5. Arbitrary hex color in Tailwind class strings
    const hexClassRegex = /-\[#([0-9a-fA-F]{3,8})\]/g;
    let hexMatch;
    while ((hexMatch = hexClassRegex.exec(content)) !== null) {
      const lineNum = findLineNumber(content, hexMatch.index);
      const line = lines[lineNum - 1].trim();
      if (line.startsWith('//') || line.startsWith('*')) continue;

      errorCount++;
      results.push({
        ruleId: 'ARBITRARY_HEX_COLOR',
        title: 'Arbitrary hex color used instead of semantic design token',
        severity: 'error',
        description: 'Dartify enforces dark-first semantic tokens (bg-background, bg-card, text-foreground, border-border/40, bg-primary). Do not use one-off hex colors.',
        filePath: relPath,
        lineNum,
        snippet: line,
      });
    }

    // 6. Ad-hoc modal overlay check
    const modalRegex = /className=["'][^"']*fixed\s+inset-0[^"']*z-50[^"']*backdrop-blur[^"']*["']/g;
    let modalMatch;
    while ((modalMatch = modalRegex.exec(content)) !== null) {
      if (relPath.includes('AppHeader.tsx') || relPath.includes('TVHeader.tsx') || relPath.includes('IdleStationScreen.tsx')) {
        continue;
      }
      const lineNum = findLineNumber(content, modalMatch.index);
      const line = lines[lineNum - 1].trim();

      warningCount++;
      results.push({
        ruleId: 'ADHOC_MODAL_OVERLAY',
        title: 'Ad-hoc modal overlay bypassing <Dialog>',
        severity: 'warning',
        description: 'Overlays and modals should use <Dialog>, <DialogContent>, <DialogHeader>, <DialogBody>, <DialogFooter> from "@/components/ui/dialog" for consistent focus trapping and standard responsive paddings.',
        filePath: relPath,
        lineNum,
        snippet: line,
      });
    }

    // 7. Tier 2 tabs / filters illegally using solid bg-primary
    const tabPrimaryRegex = /TabsTrigger[^>]*\b(bg-primary|data-\[state=active\]:bg-primary)\b/g;
    let tabMatch;
    while ((tabMatch = tabPrimaryRegex.exec(content)) !== null) {
      const lineNum = findLineNumber(content, tabMatch.index);
      const line = lines[lineNum - 1].trim();

      errorCount++;
      results.push({
        ruleId: 'SOLID_PRIMARY_TAB_TRIGGER',
        title: 'Solid bg-primary used on Tab / Filter pill',
        severity: 'error',
        description: 'Tier 2 tabs and filter chips must use unboxed elevated card pills (bg-card border-border/60 text-foreground font-semibold shadow-xs). Solid primary is reserved exclusively for primary CTA buttons.',
        filePath: relPath,
        lineNum,
        snippet: line,
      });
    }

    // 8. divide-x on flex-wrap or multi-row divide-y grid containers
    lines.forEach((line, idx) => {
      const hasDivideX = line.includes('divide-x');
      const hasWrap = line.includes('flex-wrap');
      const hasMultiRowGrid = line.includes('divide-y') && (line.includes('grid-cols-') || line.includes('grid '));

      if (hasDivideX && (hasWrap || hasMultiRowGrid)) {
        errorCount++;
        results.push({
          ruleId: 'DIVIDE_X_ON_WRAPPING_GRID',
          title: 'divide-x artifact on wrapping or multi-row grid container',
          severity: 'error',
          description: 'Tailwind divide-x produces an orphaned left border (|) on wrapped items or row collisions. Use gap spacing or a single continuous overflow-x-auto horizontal flex strip.',
          filePath: relPath,
          lineNum: idx + 1,
          snippet: line.trim(),
        });
      }
    });

    // 9. Action icon missing shrink-0 clearance in buttons/cards
    lines.forEach((line, idx) => {
      if (line.includes('size="icon"') && line.includes('<Button') && !line.includes('shrink-0')) {
        warningCount++;
        results.push({
          ruleId: 'ACTION_ICON_MISSING_SHRINK_0',
          title: 'Action icon button missing shrink-0 clearance',
          severity: 'warning',
          description: 'Action buttons on cards or badges (edit, delete, close) must have dedicated flex clearance (shrink-0) to prevent overlapping titles or status badges.',
          filePath: relPath,
          lineNum: idx + 1,
          snippet: line.trim(),
        });
      }
    });

    // 10. DialogFooter custom layout overrides
    lines.forEach((line, idx) => {
      if (line.includes('<DialogFooter') && (line.includes('className=') && (line.includes('justify-') || line.includes('gap-') || line.includes('px-') || line.includes('py-')))) {
        warningCount++;
        results.push({
          ruleId: 'DIALOG_FOOTER_LAYOUT_OVERRIDE',
          title: 'Custom layout overrides on <DialogFooter>',
          severity: 'warning',
          description: '<DialogFooter> provides standardized responsive padding, border-t, and right-aligned buttons. Do not override its alignment or padding.',
          filePath: relPath,
          lineNum: idx + 1,
          snippet: line.trim(),
        });
      }
    });

    // 11. Deprecated button variants check
    lines.forEach((line, idx) => {
      if (line.includes('<Button') && (line.includes('variant="destructive"') || line.includes('variant="secondary"') || line.includes('variant="link"'))) {
        warningCount++;
        results.push({
          ruleId: 'DEPRECATED_BUTTON_VARIANT',
          title: 'Deprecated button variant used',
          severity: 'warning',
          description: 'Dartify button system supports only primary (default), secondary (outline), and tertiary (ghost). Migrate away from destructive/secondary/link.',
          filePath: relPath,
          lineNum: idx + 1,
          snippet: line.trim(),
        });
      }
    });

    // 12. Sub-page top bar missing backHref check
    const isSubPage =
      (relPath.includes('/new/page.tsx') ||
        relPath.includes('/edit/page.tsx') ||
        (relPath.match(/\/\[[^\]]+\]\/page\.tsx/) && !relPath.includes('match/[id]')));

    if (isSubPage && content.includes('<AppHeader') && !content.includes('backHref')) {
      warningCount++;
      results.push({
        ruleId: 'SUBPAGE_MISSING_BACK_HREF',
        title: 'Sub-page or detail screen AppHeader missing backHref',
        severity: 'warning',
        description: 'Detail and sub-pages must pass backHref and backLabel to <AppHeader> for uniform top-bar navigation.',
        filePath: relPath,
        lineNum: 1,
        snippet: relPath,
      });
    }
  }

  // Print Report
  if (results.length === 0) {
    console.log(`✅ Scanned ${allFiles.length} files across app, features, and components.`);
    console.log('🎉 0 component or visual consistency violations found!\n');
    return 0;
  }

  console.log(`⚠️  Scanned ${allFiles.length} files. Found ${results.length} consistency violation(s) (${errorCount} error(s), ${warningCount} warning(s)):\n`);

  // Group by Rule ID
  const grouped = results.reduce((acc, item) => {
    acc[item.ruleId] = acc[item.ruleId] || [];
    acc[item.ruleId].push(item);
    return acc;
  }, {});

  for (const [ruleId, items] of Object.entries(grouped)) {
    const first = items[0];
    const badge = first.severity === 'error' ? '❌ [ERROR]' : '⚠️  [WARN]';
    console.log(`${badge} ${first.title} (${items.length} occurrence${items.length > 1 ? 's' : ''})`);
    console.log(`   Rule: ${first.description}`);
    console.log('   Occurrences:');

    for (const item of items) {
      console.log(`     • ${item.filePath}:${item.lineNum}`);
      if (item.snippet) {
        console.log(`       \`${item.snippet.slice(0, 100)}${item.snippet.length > 100 ? '...' : ''}\``);
      }
    }
    console.log('');
  }

  console.log(`------------------------------------------------------------`);
  console.log(`Audit Summary: ${errorCount} error(s), ${warningCount} warning(s) in ${allFiles.length} scanned files.`);
  console.log(`Run 'node .agents/skills/component-consistency-audit/scripts/audit-ui-consistency.mjs' anytime to re-check.\n`);

  return errorCount > 0 ? 1 : 0;
}

const exitCode = runAudit();
if (process.argv.includes('--strict')) {
  process.exit(exitCode);
}
