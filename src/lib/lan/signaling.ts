import { createClient } from '@/lib/supabase/client';

export type LanSignalType =
  | 'peer_join'
  | 'host_announce'
  | 'offer'
  | 'answer'
  | 'candidate'
  | 'peer_leave';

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

export interface HostAnnouncePayload {
  hostPeerId: string;
  tournamentId: string;
  timestamp: number;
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
  isReady: () => boolean;
}

/**
 * Creates an ephemeral broadcast signaling channel for WebRTC negotiation between
 * the organizer host and scorer stations over the same tournament.
 * Safely queues outgoing signals until the Supabase Realtime channel reaches SUBSCRIBED.
 */
export function createLanSignalingChannel(
  tournamentId: string,
  myPeerId: string,
  onSignal: (signal: LanSignal) => void,
  onSubscribed?: () => void
): LanSignalingConnection {
  const supabase = createClient();
  const channelName = `lan_signal_${tournamentId}`;

  let isChannelSubscribed = false;
  const queuedSignals: Array<{
    type: LanSignalType;
    payload: unknown;
    toPeerId?: string;
    resolve: (ok: boolean) => void;
  }> = [];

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
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        isChannelSubscribed = true;
        onSubscribed?.();

        // Flush any signals queued before subscription was established
        while (queuedSignals.length > 0) {
          const item = queuedSignals.shift();
          if (item) {
            void dispatchSignal(item.type, item.payload, item.toPeerId).then(item.resolve);
          }
        }
      } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR' || status === 'CLOSED') {
        isChannelSubscribed = false;
      }
    });

  const dispatchSignal = async <T>(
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

  const sendSignal = async <T>(
    type: LanSignalType,
    payload: T,
    toPeerId?: string
  ): Promise<boolean> => {
    if (!isChannelSubscribed) {
      return new Promise<boolean>((resolve) => {
        queuedSignals.push({
          type,
          payload,
          toPeerId,
          resolve,
        });
      });
    }

    return dispatchSignal(type, payload, toPeerId);
  };

  const close = () => {
    try {
      supabase.removeChannel(channel);
    } catch {
      // Ignore cleanup error
    }
  };

  return {
    sendSignal,
    close,
    isReady: () => isChannelSubscribed,
  };
}

/**
 * Standard serialization for ICE candidates across mobile browsers
 */
export function serializeIceCandidate(candidate: RTCIceCandidate): RTCIceCandidateInit {
  return {
    candidate: candidate.candidate,
    sdpMid: candidate.sdpMid,
    sdpMLineIndex: candidate.sdpMLineIndex,
    usernameFragment: candidate.usernameFragment,
  };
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
