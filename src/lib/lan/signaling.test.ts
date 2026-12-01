import { describe, it, expect, vi } from 'vitest';
import {
  DEFAULT_RTC_CONFIGURATION,
  createLanSignalingChannel,
  isPeerActiveOrNegotiating,
  type PeerJoinPayload,
} from './signaling';

// Mock Supabase client
const mockSend = vi.fn();
const mockSubscribe = vi.fn((cb?: (status: string) => void) => {
  cb?.('SUBSCRIBED');
  return mockChannel;
});
const mockOn = vi.fn();
const mockChannel = {
  on: mockOn.mockReturnThis(),
  subscribe: mockSubscribe,
  send: mockSend,
};

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    channel: () => mockChannel,
    removeChannel: vi.fn(),
  }),
}));

describe('lib/lan/signaling', () => {
  it('exposes default RTC configuration with STUN servers', () => {
    expect(DEFAULT_RTC_CONFIGURATION.iceServers).toEqual([
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ]);
  });

  it('subscribes to broadcast signals and sends typed messages', async () => {
    mockSend.mockResolvedValueOnce('ok');
    const onSignal = vi.fn();

    const signaling = createLanSignalingChannel('t-123', 'peer-host', onSignal);

    const joinPayload: PeerJoinPayload = {
      role: 'scorer',
      stationSessionId: 'station-1',
      stationName: 'Board 1',
      boardNumber: 1,
    };

    const sent = await signaling.sendSignal('peer_join', joinPayload, 'target-host');
    expect(sent).toBe(true);
    expect(mockSend).toHaveBeenCalledWith({
      type: 'broadcast',
      event: 'lan_signal',
      payload: expect.objectContaining({
        type: 'peer_join',
        tournamentId: 't-123',
        fromPeerId: 'peer-host',
        toPeerId: 'target-host',
        payload: joinPayload,
      }),
    });

    signaling.close();
  });

  it('treats DTLS/SCTP handshake after ICE connected/completed as negotiating', () => {
    expect(
      isPeerActiveOrNegotiating({ connectionState: 'connecting', iceConnectionState: 'connected' }, 'connecting')
    ).toBe(true);
    expect(
      isPeerActiveOrNegotiating({ connectionState: 'connected', iceConnectionState: 'completed' }, 'connecting')
    ).toBe(true);
    expect(
      isPeerActiveOrNegotiating({ connectionState: 'failed', iceConnectionState: 'failed' }, 'closed')
    ).toBe(false);
    expect(
      isPeerActiveOrNegotiating({ connectionState: 'disconnected', iceConnectionState: 'disconnected' }, 'open')
    ).toBe(true);
    expect(isPeerActiveOrNegotiating(null, null)).toBe(false);
  });
});
