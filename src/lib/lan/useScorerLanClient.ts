'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { SyncSnapshotPayload } from '@/domain/match/types';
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
  serializeIceCandidate,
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
  const earlyCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const onAckReceivedRef = useRef(onAckReceived);
  onAckReceivedRef.current = onAckReceived;

  const stationNameRef = useRef(stationName);
  stationNameRef.current = stationName;
  const boardNumberRef = useRef(boardNumber);
  boardNumberRef.current = boardNumber;
  const boardIdRef = useRef(boardId);
  boardIdRef.current = boardId;
  const matchIdRef = useRef(matchId);
  matchIdRef.current = matchId;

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

      setConnectionState('connected');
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

  // Send updated metadata over active DataChannel without tearing down the WebRTC connection
  useEffect(() => {
    const dc = dataChannelRef.current;
    if (dc && dc.readyState === 'open') {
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
      try {
        dc.send(serializeLanMessage(hello));
      } catch {
        // Ignore send errors
      }
    }
  }, [stationName, boardNumber, boardId, matchId, tournamentId, myPeerId, stationSessionId]);

  useEffect(() => {
    if (!enabled || !tournamentId || !stationSessionId || typeof window === 'undefined') {
      setConnectionState('idle');
      return;
    }

    // Modern mobile browsers disable RTCPeerConnection in insecure HTTP contexts (non-localhost)
    if (typeof window.RTCPeerConnection === 'undefined') {
      console.warn(
        '[Dartify LAN] RTCPeerConnection unavailable. WebRTC requires a secure context (HTTPS or localhost).'
      );
      setConnectionState('disconnected');
      return;
    }

    let isDisposed = false;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let joinBeaconTimer: ReturnType<typeof setInterval> | null = null;

    function sendJoinBeacon() {
      if (isDisposed) return;
      const joinPayload: PeerJoinPayload = {
        role: 'scorer',
        stationSessionId,
        stationName: stationNameRef.current,
        boardNumber: boardNumberRef.current,
        boardId: boardIdRef.current,
        matchId: matchIdRef.current,
      };

      void signaling.sendSignal<PeerJoinPayload>('peer_join', joinPayload);
    }

    function connect() {
      if (isDisposed) return;
      cleanupConnection();

      setConnectionState('connecting');
      sendJoinBeacon();
    }

    const signaling = createLanSignalingChannel(
      tournamentId,
      myPeerId,
      handleIncomingSignal,
      connect
    );

    // Periodically re-announce join only when truly disconnected and not actively negotiating
    joinBeaconTimer = setInterval(() => {
      const pc = pcRef.current;
      const isConnected = dataChannelRef.current?.readyState === 'open';
      const isNegotiating =
        pc &&
        (pc.connectionState === 'connecting' || pc.connectionState === 'new') &&
        (pc.iceConnectionState === 'checking' || pc.iceConnectionState === 'new');

      if (!isConnected && !isNegotiating) {
        sendJoinBeacon();
      }
    }, 6000);

    async function handleIncomingSignal(signal: LanSignal) {
      if (isDisposed) return;

      switch (signal.type) {
        case 'host_announce': {
          // If the host just announced itself and we're not connected/negotiating, request connection
          const pc = pcRef.current;
          const isConnected = dataChannelRef.current?.readyState === 'open';
          const isNegotiating =
            pc &&
            (pc.connectionState === 'connecting' || pc.connectionState === 'new') &&
            (pc.iceConnectionState === 'checking' || pc.iceConnectionState === 'new');

          if (!isConnected && !isNegotiating) {
            connect();
          }
          break;
        }

        case 'offer': {
          const { sdp } = signal.payload as SdpPayload;
          const hostPeerId = signal.fromPeerId;
          console.log('[Dartify LAN Scorer] Received WebRTC offer from host:', hostPeerId);

          try {
            cleanupConnection();

            const pc = new RTCPeerConnection(DEFAULT_RTC_CONFIGURATION);
            pcRef.current = pc;

            pc.onicecandidate = (event) => {
              if (event.candidate) {
                console.log('[Dartify LAN Scorer] Gathered local ICE candidate:', event.candidate.candidate);
                void signaling.sendSignal<CandidatePayload>(
                  'candidate',
                  { candidate: serializeIceCandidate(event.candidate) },
                  hostPeerId
                );
              }
            };

            const handleStateChange = () => {
              const conn = pc.connectionState;
              const ice = pc.iceConnectionState;
              console.log(`[Dartify LAN Scorer] State: connectionState=${conn}, iceConnectionState=${ice}`);
              if ((conn === 'connected' || ice === 'connected') && dataChannelRef.current?.readyState === 'open') {
                setConnectionState('connected');
              } else if (
                conn === 'disconnected' ||
                conn === 'failed' ||
                conn === 'closed' ||
                ice === 'failed'
              ) {
                setConnectionState('disconnected');
                scheduleReconnect();
              }
            };

            pc.onconnectionstatechange = handleStateChange;
            pc.oniceconnectionstatechange = handleStateChange;

            pc.ondatachannel = (event) => {
              const dc = event.channel;
              dataChannelRef.current = dc;

              const handleOpen = () => {
                console.log('[Dartify LAN Scorer] DataChannel OPEN! Connected directly to Organizer Host over LAN.');
                setConnectionState('connected');

                // Send immediate hello handshake with station metadata
                const hello = createLanMessage<PeerHelloPayload>(
                  'PEER_HELLO',
                  tournamentIdRef.current,
                  myPeerIdRef.current,
                  {
                    stationSessionId,
                    stationName: stationNameRef.current,
                    boardNumber: boardNumberRef.current,
                    boardId: boardIdRef.current,
                    matchId: matchIdRef.current,
                  }
                );
                try {
                  dc.send(serializeLanMessage(hello));
                } catch (e) {
                  console.warn('[Dartify LAN Scorer] Failed to send PEER_HELLO:', e);
                }
              };

              dc.onopen = handleOpen;
              if (dc.readyState === 'open') {
                handleOpen();
              }

              dc.onclose = () => {
                console.log('[Dartify LAN Scorer] DataChannel closed');
                setConnectionState('disconnected');
                scheduleReconnect();
              };

              dc.onerror = (err) => {
                console.warn('[Dartify LAN Scorer] DataChannel error:', err);
                setConnectionState('disconnected');
                scheduleReconnect();
              };

              dc.onmessage = (msgEvent) => {
                if (dataChannelRef.current?.readyState === 'open') {
                  setConnectionState('connected');
                }

                const message = parseLanMessage(msgEvent.data);
                if (!message) return;

                switch (message.type) {
                  case 'PEER_WELCOME': {
                    console.log('[Dartify LAN Scorer] Received PEER_WELCOME from organizer host');
                    setConnectionState('connected');
                    break;
                  }

                  case 'SNAPSHOT_ACK': {
                    const ack = message.payload as SnapshotAckPayload;
                    onAckReceivedRef.current?.(ack);
                    break;
                  }

                  case 'HEARTBEAT_PING': {
                    const ping = message.payload as HeartbeatPayload;
                    const pong = createLanMessage<HeartbeatPayload>(
                      'HEARTBEAT_PONG',
                      tournamentIdRef.current,
                      myPeerIdRef.current,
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

            // Flush any early candidates that arrived before the offer's remote description was set
            const early = [...earlyCandidatesRef.current];
            earlyCandidatesRef.current = [];
            for (const c of early) {
              try {
                await pc.addIceCandidate(c);
              } catch (err) {
                console.warn('[Dartify LAN Scorer] Error flushing early candidate:', err);
              }
            }

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);

            await signaling.sendSignal<SdpPayload>('answer', { sdp: answer }, hostPeerId);
            console.log('[Dartify LAN Scorer] Sent WebRTC answer to host:', hostPeerId);
          } catch (err) {
            console.warn('[Dartify LAN Scorer] Failed to handle host offer:', err);
            setConnectionState('disconnected');
            scheduleReconnect();
          }
          break;
        }

        case 'candidate': {
          const pc = pcRef.current;
          const { candidate } = signal.payload as CandidatePayload;
          if (!candidate?.candidate) return;

          console.log('[Dartify LAN Scorer] Received candidate from host:', candidate.candidate);
          try {
            if (pc && pc.remoteDescription) {
              await pc.addIceCandidate(candidate);
            } else {
              earlyCandidatesRef.current.push(candidate);
            }
          } catch (err) {
            console.warn('[Dartify LAN Scorer] Error adding candidate:', err);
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
      earlyCandidatesRef.current = [];
      setRttMs(null);
    }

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
      if (joinBeaconTimer) clearInterval(joinBeaconTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      signaling.close();
      cleanupConnection();
      setConnectionState('idle');
    };
  }, [
    tournamentId,
    stationSessionId,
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
