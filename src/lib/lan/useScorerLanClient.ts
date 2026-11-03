'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { SyncSnapshotPayload } from '@/app/match/actions';
import {
  createLanMessage,
  parseLanMessage,
  serializeLanMessage,
  type SnapshotAckPayload,
  type HeartbeatPayload,
  type PeerHelloPayload,
} from '@/domain/lan/protocol';
import {
  createLanSignalingChannel,
  DEFAULT_RTC_CONFIGURATION,
  type CandidatePayload,
  type LanSignal,
  type PeerJoinPayload,
  type SdpPayload,
} from './signaling';

export interface UseScorerLanClientOptions {
  tournamentId: string;
  stationSessionId: string;
  stationName: string | null;
  boardNumber?: number | null;
  boardId?: string | null;
  matchId?: string | null;
  enabled?: boolean;
  onAckReceived?: (ack: SnapshotAckPayload) => void;
}

export type LanClientConnectionState = 'idle' | 'connecting' | 'connected' | 'disconnected';

export interface ScorerLanClientState {
  isConnected: boolean;
  connectionState: LanClientConnectionState;
  rttMs: number | null;
  sendSnapshot: (payload: SyncSnapshotPayload) => boolean;
}

export function useScorerLanClient({
  tournamentId,
  stationSessionId,
  stationName,
  boardNumber,
  boardId,
  matchId,
  enabled = true,
  onAckReceived,
}: UseScorerLanClientOptions): ScorerLanClientState {
  const [connectionState, setConnectionState] = useState<LanClientConnectionState>('idle');
  const [rttMs, setRttMs] = useState<number | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const onAckReceivedRef = useRef(onAckReceived);
  onAckReceivedRef.current = onAckReceived;

  const myPeerId = `scorer_${stationSessionId}_${tournamentId}`;
  const tournamentIdRef = useRef(tournamentId);
  tournamentIdRef.current = tournamentId;

  const myPeerIdRef = useRef(myPeerId);
  myPeerIdRef.current = myPeerId;

  const sendSnapshot = useCallback(
    (payload: SyncSnapshotPayload): boolean => {
      const dc = dataChannelRef.current;
      if (!dc || dc.readyState !== 'open') {
        return false;
      }

      try {
        const message = createLanMessage(
          'MATCH_SNAPSHOT',
          tournamentIdRef.current,
          myPeerIdRef.current,
          payload
        );
        dc.send(serializeLanMessage(message));
        return true;
      } catch (err) {
        console.warn('[LAN Scorer] Failed to send snapshot over DataChannel:', err);
        return false;
      }
    },
    []
  );

  useEffect(() => {
    if (!enabled || !tournamentId || !stationSessionId || typeof window === 'undefined') {
      setConnectionState('idle');
      return;
    }

    let isDisposed = false;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    const signaling = createLanSignalingChannel(tournamentId, myPeerId, handleIncomingSignal);

    function connect() {
      if (isDisposed) return;
      cleanupConnection();

      setConnectionState('connecting');

      // Send join announcement to the organizer host
      const joinPayload: PeerJoinPayload = {
        role: 'scorer',
        stationSessionId,
        stationName,
        boardNumber,
        boardId,
        matchId,
      };

      void signaling.sendSignal<PeerJoinPayload>('peer_join', joinPayload);
    }

    async function handleIncomingSignal(signal: LanSignal) {
      if (isDisposed) return;

      switch (signal.type) {
        case 'offer': {
          const { sdp } = signal.payload as SdpPayload;
          const hostPeerId = signal.fromPeerId;

          try {
            cleanupConnection();

            const pc = new RTCPeerConnection(DEFAULT_RTC_CONFIGURATION);
            pcRef.current = pc;

            pc.onicecandidate = (event) => {
              if (event.candidate) {
                void signaling.sendSignal<CandidatePayload>(
                  'candidate',
                  { candidate: event.candidate.toJSON() },
                  hostPeerId
                );
              }
            };

            pc.onconnectionstatechange = () => {
              if (
                pc.connectionState === 'disconnected' ||
                pc.connectionState === 'failed' ||
                pc.connectionState === 'closed'
              ) {
                setConnectionState('disconnected');
                scheduleReconnect();
              }
            };

            pc.ondatachannel = (event) => {
              const dc = event.channel;
              dataChannelRef.current = dc;

              dc.onopen = () => {
                setConnectionState('connected');

                // Send immediate hello handshake with station metadata
                const hello = createLanMessage<PeerHelloPayload>(
                  'PEER_HELLO',
                  tournamentId,
                  myPeerId,
                  {
                    stationSessionId,
                    stationName,
                    boardNumber,
                    boardId,
                    matchId,
                  }
                );
                dc.send(serializeLanMessage(hello));
              };

              dc.onclose = () => {
                setConnectionState('disconnected');
                scheduleReconnect();
              };

              dc.onerror = () => {
                setConnectionState('disconnected');
                scheduleReconnect();
              };

              dc.onmessage = (msgEvent) => {
                const message = parseLanMessage(msgEvent.data);
                if (!message) return;

                switch (message.type) {
                  case 'SNAPSHOT_ACK': {
                    const ack = message.payload as SnapshotAckPayload;
                    onAckReceivedRef.current?.(ack);
                    break;
                  }

                  case 'HEARTBEAT_PING': {
                    const ping = message.payload as HeartbeatPayload;
                    const pong = createLanMessage<HeartbeatPayload>(
                      'HEARTBEAT_PONG',
                      tournamentId,
                      myPeerId,
                      {
                        sentAt: ping.sentAt,
                        receivedAt: Date.now(),
                      }
                    );
                    if (dc.readyState === 'open') {
                      dc.send(serializeLanMessage(pong));
                    }
                    break;
                  }

                  case 'HEARTBEAT_PONG': {
                    const pong = message.payload as HeartbeatPayload;
                    setRttMs(Math.max(1, Date.now() - pong.sentAt));
                    break;
                  }
                }
              };
            };

            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            await signaling.sendSignal<SdpPayload>('answer', { sdp: answer }, hostPeerId);
          } catch (err) {
            console.warn('[LAN Scorer] Failed to handle host offer:', err);
            setConnectionState('disconnected');
            scheduleReconnect();
          }
          break;
        }

        case 'candidate': {
          const pc = pcRef.current;
          if (!pc) return;
          const { candidate } = signal.payload as CandidatePayload;
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch {
            // Ignore candidate error
          }
          break;
        }
      }
    }

    function scheduleReconnect() {
      if (isDisposed || reconnectTimeout) return;
      reconnectTimeout = setTimeout(() => {
        reconnectTimeout = null;
        connect();
      }, 3000);
    }

    function cleanupConnection() {
      if (dataChannelRef.current) {
        try {
          dataChannelRef.current.close();
        } catch {
          // Ignore
        }
        dataChannelRef.current = null;
      }
      if (pcRef.current) {
        try {
          pcRef.current.close();
        } catch {
          // Ignore
        }
        pcRef.current = null;
      }
      setRttMs(null);
    }

    connect();

    // Reconnect immediately when mobile device wakes up
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        const dc = dataChannelRef.current;
        if (!dc || dc.readyState !== 'open') {
          connect();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      isDisposed = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      document.removeEventListener('visibilitychange', handleVisibility);
      signaling.close();
      cleanupConnection();
      setConnectionState('idle');
    };
  }, [
    tournamentId,
    stationSessionId,
    stationName,
    boardNumber,
    boardId,
    matchId,
    enabled,
    myPeerId,
  ]);

  return {
    isConnected: connectionState === 'connected',
    connectionState,
    rttMs,
    sendSnapshot,
  };
}
