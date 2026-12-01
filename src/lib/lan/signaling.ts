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

  const flushQueue = () => {
    while (queuedSignals.length > 0) {
      const item = queuedSignals.shift();
      if (item) {
        void dispatchSignal(item.type, item.payload, item.toPeerId).then(item.resolve);
      }
    }
  };

  const markSubscribed = () => {
    if (!isChannelSubscribed) {
      isChannelSubscribed = true;
      console.log(`[Dartify LAN Signaling] Channel ${channelName} is SUBSCRIBED (${myPeerId})`);
      onSubscribed?.();
      flushQueue();
    }
  };

  channel
    .on('broadcast', { event: 'lan_signal' }, (envelope) => {
      const signal = envelope?.payload as LanSignal | undefined;
      if (!signal || signal.tournamentId !== tournamentId) return;
      // Filter out messages directed to a different peer
      if (signal.toPeerId && signal.toPeerId !== myPeerId) return;
      console.log(`[Dartify LAN Signaling] Received ${signal.type} from ${signal.fromPeerId} to ${signal.toPeerId || 'broadcast'}`);
      onSignal(signal);
    })
    .subscribe((status, err) => {
      console.log(`[Dartify LAN Signaling] Channel ${channelName} status: ${status}`, err || '');
      if (status === 'SUBSCRIBED') {
        markSubscribed();
      } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR' || status === 'CLOSED') {
        isChannelSubscribed = false;
      }
    });

  // If the channel is already joined on an existing instance, trigger immediately
  if ((channel as unknown as { state?: string }).state === 'joined') {
    markSubscribed();
  }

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

    console.log(`[Dartify LAN Signaling] Dispatching ${type} from ${myPeerId} to ${toPeerId || 'broadcast'}`);
    try {
      const res = await channel.send({
        type: 'broadcast',
        event: 'lan_signal',
        payload: signal,
      });
      return res === 'ok';
    } catch (err) {
      console.warn(`[Dartify LAN Signaling] Failed to send ${type}:`, err);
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
 * Supports optional TURN relay via environment variables when mDNS/P2P is restricted.
 */
export function getRtcConfiguration(): RTCConfiguration {
  const iceServers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  const turnUrl = process.env.NEXT_PUBLIC_TURN_SERVER_URL;
  if (turnUrl) {
    const turnUsername = process.env.NEXT_PUBLIC_TURN_USERNAME;
    const turnCredential = process.env.NEXT_PUBLIC_TURN_CREDENTIAL;
    iceServers.push({
      urls: turnUrl.split(',').map((u) => u.trim()),
      username: turnUsername,
      credential: turnCredential,
    });
  }

  return { iceServers };
}

export const DEFAULT_RTC_CONFIGURATION: RTCConfiguration = getRtcConfiguration();

/**
 * Returns true when a peer connection is open or still negotiating (including DTLS/SCTP after ICE completes).
 */
export function isPeerActiveOrNegotiating(
  pc: Pick<RTCPeerConnection, 'connectionState' | 'iceConnectionState'> | null | undefined,
  dataChannelReadyState?: RTCDataChannelState | null
): boolean {
  if (dataChannelReadyState === 'open') return true;
  if (!pc) return false;
  const connActive =
    pc.connectionState === 'new' ||
    pc.connectionState === 'connecting' ||
    pc.connectionState === 'connected';
  const iceActive =
    pc.iceConnectionState === 'new' ||
    pc.iceConnectionState === 'checking' ||
    pc.iceConnectionState === 'connected' ||
    pc.iceConnectionState === 'completed';
  return connActive && iceActive;
}
