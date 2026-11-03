import { createClient } from '@/lib/supabase/client';

export type LanSignalType = 'peer_join' | 'offer' | 'answer' | 'candidate' | 'peer_leave';

export interface LanSignal<T = unknown> {
  type: LanSignalType;
  tournamentId: string;
  fromPeerId: string;
  toPeerId?: string;
  payload: T;
  timestamp: number;
}

export interface PeerJoinPayload {
  role: 'host' | 'scorer';
  stationSessionId: string;
  stationName: string | null;
  boardNumber?: number | null;
  boardId?: string | null;
  matchId?: string | null;
}

export interface SdpPayload {
  sdp: RTCSessionDescriptionInit;
}

export interface CandidatePayload {
  candidate: RTCIceCandidateInit;
}

export interface LanSignalingConnection {
  sendSignal: <T>(
    type: LanSignalType,
    payload: T,
    toPeerId?: string
  ) => Promise<boolean>;
  close: () => void;
}

/**
 * Creates an ephemeral broadcast signaling channel for WebRTC negotiation between
 * the organizer host and scorer stations over the same tournament.
 */
export function createLanSignalingChannel(
  tournamentId: string,
  myPeerId: string,
  onSignal: (signal: LanSignal) => void
): LanSignalingConnection {
  const supabase = createClient();
  const channelName = `lan_signal_${tournamentId}`;

  const channel = supabase.channel(channelName, {
    config: { broadcast: { self: false } },
  });

  channel
    .on('broadcast', { event: 'lan_signal' }, (envelope) => {
      const signal = envelope?.payload as LanSignal | undefined;
      if (!signal || signal.tournamentId !== tournamentId) return;
      // Filter out messages directed to a different peer
      if (signal.toPeerId && signal.toPeerId !== myPeerId) return;
      onSignal(signal);
    })
    .subscribe();

  const sendSignal = async <T>(
    type: LanSignalType,
    payload: T,
    toPeerId?: string
  ): Promise<boolean> => {
    const signal: LanSignal<T> = {
      type,
      tournamentId,
      fromPeerId: myPeerId,
      toPeerId,
      payload,
      timestamp: Date.now(),
    };

    try {
      const res = await channel.send({
        type: 'broadcast',
        event: 'lan_signal',
        payload: signal,
      });
      return res === 'ok';
    } catch {
      return false;
    }
  };

  const close = () => {
    try {
      supabase.removeChannel(channel);
    } catch {
      // Ignore cleanup error
    }
  };

  return { sendSignal, close };
}

/**
 * Default WebRTC configuration for LAN peer connections.
 * Standard public STUN servers are included to speed up candidate gathering,
 * while local host candidates (LAN IPv4) connect directly over venue Wi-Fi.
 */
export const DEFAULT_RTC_CONFIGURATION: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 2,
};
