import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { PlayerNameLink } from './PlayerNameLink';

describe('PlayerNameLink component', () => {
  it('renders a single player name as a single profile link', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Alice Arrow',
        fallbackId: 'user-123',
      })
    );

    expect(html).toContain('href="/player/user-123"');
    expect(html).toContain('Alice Arrow');
    // Ensure only 1 <a> tag was rendered
    expect(html.match(/<a /g)?.length).toBe(1);
  });

  it('splits slash-separated names ("name1 / name2") into separate clickable links', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Piotr Nowak / Jan Kowalski',
        fallbackId: 'fallback-id',
      })
    );

    expect(html).toContain('href="/player/Piotr%20Nowak"');
    expect(html).toContain('href="/player/Jan%20Kowalski"');
    expect(html).toContain('Piotr Nowak');
    expect(html).toContain('Jan Kowalski');
    expect(html).toContain('/');
  });

  it('uses specific player IDs when explicit team player names and IDs are provided', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Team Awesome',
        teamPlayer1Name: 'Player One',
        teamPlayer1Id: 'u-one',
        teamPlayer2Name: 'Player Two',
        teamPlayer2Id: 'u-two',
      })
    );

    expect(html).toContain('href="/player/u-one"');
    expect(html).toContain('href="/player/u-two"');
    expect(html).toContain('Player One');
    expect(html).toContain('Player Two');
    expect(html).toContain('/');
  });

  it('splits multiple names ("name1 / name2 / name3") correctly', () => {
    const html = renderToString(
      React.createElement(PlayerNameLink, {
        name: 'Alpha / Beta / Gamma',
      })
    );

    expect(html).toContain('href="/player/Alpha"');
    expect(html).toContain('href="/player/Beta"');
    expect(html).toContain('href="/player/Gamma"');
  });
});
