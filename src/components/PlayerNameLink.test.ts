import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { PlayerNameLink } from './PlayerNameLink';

describe('PlayerNameLink component', () => {
  const VALID_UUID_1 = '11111111-1111-4111-8111-111111111111';
  const VALID_UUID_2 = '22222222-2222-4222-8222-222222222222';

  it('renders a single registered player (with valid UUID) as a profile link', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Alice Arrow',
        fallbackId: VALID_UUID_1,
      })
    );

    expect(html).toContain(`href="/player/${VALID_UUID_1}"`);
    expect(html).toContain('Alice Arrow');
    expect(html.match(/<a /g)?.length).toBe(1);
  });

  it('renders an unregistered player (no UUID or invalid UUID) as unclickable plain text', () => {
    const htmlNoId = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Guest Player',
      })
    );

    expect(htmlNoId).not.toContain('<a ');
    expect(htmlNoId).toContain('Guest Player');

    const htmlNonUuid = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Piotr Nowak',
        fallbackId: 'not-a-valid-uuid',
      })
    );

    expect(htmlNonUuid).not.toContain('<a ');
    expect(htmlNonUuid).toContain('Piotr Nowak');
  });

  it('uses specific player IDs when explicit team player names and IDs are provided', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Team Awesome',
        teamPlayer1Name: 'Player One',
        teamPlayer1Id: VALID_UUID_1,
        teamPlayer2Name: 'Player Two',
        teamPlayer2Id: VALID_UUID_2,
      })
    );

    expect(html).toContain(`href="/player/${VALID_UUID_1}"`);
    expect(html).toContain(`href="/player/${VALID_UUID_2}"`);
    expect(html).toContain('Player One');
    expect(html).toContain('Player Two');
    expect(html).toContain('/');
    expect(html.match(/<a /g)?.length).toBe(2);
  });

  it('renders registered player as link and guest player as plain text in doubles pair', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Piotr Nowak / Jan Kowalski',
        teamPlayer1Id: VALID_UUID_1,
        teamPlayer2Id: null, // Jan Kowalski is a guest
      })
    );

    expect(html).toContain(`href="/player/${VALID_UUID_1}"`);
    expect(html).not.toContain(`href="/player/${VALID_UUID_2}"`);
    expect(html).toContain('Piotr Nowak');
    expect(html).toContain('Jan Kowalski');
    expect(html).toContain('/');
    // Exactly 1 <a> tag (for Piotr Nowak), Jan Kowalski is <span>
    expect(html.match(/<a /g)?.length).toBe(1);
    expect(html).toContain('<span class="truncate select-text cursor-default min-w-0">Jan Kowalski</span>');
  });

  it('renders registered players as plain text when disableLink is true', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Piotr Nowak',
        fallbackId: VALID_UUID_1,
        disableLink: true,
      })
    );

    expect(html).not.toContain('<a ');
    expect(html).toContain('Piotr Nowak');
  });

  it('strips block, padding and layout classes from individual name nodes in doubles pairs to avoid full-width stacking', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Player One / Player Two',
        className: 'block py-2 font-medium text-foreground truncate',
        linkClassName: 'block py-2 font-medium text-foreground hover:text-primary hover:underline truncate',
      })
    );

    // Outer wrapper has inline-flex, not block
    expect(html).toContain('inline-flex items-center');
    expect(html).not.toMatch(/<span[^>]*class="[^"]*\bblock\b[^"]*"[^>]*>/);
    // Sub-names should NOT have block or py-2
    expect(html).not.toMatch(/<span[^>]*class="[^"]*\bpy-2\b[^"]*"[^>]*>Player (One|Two)<\/span>/);
    expect(html).not.toMatch(/<span[^>]*class="[^"]*\bblock\b[^"]*"[^>]*>Player (One|Two)<\/span>/);
  });

  it('renders all as unclickable text if slash-separated pair has no registered IDs', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Alpha / Beta',
      })
    );

    expect(html).not.toContain('<a ');
    expect(html).toContain('Alpha');
    expect(html).toContain('Beta');
    expect(html).toContain('/');
  });

  it('strips flex-1 and layout classes from individual name nodes in doubles pairs to avoid spreading', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Player One / Player Two',
        className: 'truncate text-xs min-w-0 flex-1 font-semibold',
      })
    );

    // Root wrapper preserves flex-1 for table layout
    expect(html).toContain('flex-1');
    // Inner span nodes must NOT have flex-1
    expect(html).toContain('<span class="select-text cursor-default truncate text-xs min-w-0 font-semibold">Player One</span>');
    expect(html).toContain('<span class="select-text cursor-default truncate text-xs min-w-0 font-semibold">Player Two</span>');
    expect(html).not.toMatch(/<span[^>]*class="[^"]*flex-1[^"]*"[^>]*>Player (One|Two)<\/span>/);
  });
});
