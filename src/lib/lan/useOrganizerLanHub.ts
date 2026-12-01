'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { SyncSnapshotPayload } from '@/domain/match/types';
import {
  createLanMessage,
  parseLanMessage,
  serializeLanMessage,
  type PeerHelloPayload,
  type SnapshotAckPayload,
  type HeartbeatPayload,
} from '@/domain/lan/protocol';
import {
  createLanSignalingChannel,
  DEFAULT_RTC_CONFIGURATION,
  isPeerActiveOrNegotiating,
  serializeIceCandidate,
  type CandidatePayload,
  type HostAnnouncePayload,
  type LanSignal,
  type PeerJoinPayload,
  type SdpPayload,
} from './signaling';

export interface ConnectedPeerInfo {
  peerId: string;
  stationSessionId: string;
  stationName: string | null;
  boardNumber?: number | null;
  boardId?: string | null;
  matchId?: string | null;
  rttMs: number | null;
  connectedAt: number;
  lastSeenAt: number;
}

export interface UseOrganizerLanHubOptions {
  tournamentId: string;
  hostSessionId: string;
  enabled?: boolean;
  onSnapshotReceived?: (snapshot: SyncSnapshotPayload) => void;
}

export interface OrganizerLanHubState {
  isListening: boolean;
  connectedCount: number;
  peers: ConnectedPeerInfo[];
}

export function useOrganizerLanHub({
  tournamentId,
  hostSessionId,
  enabled = true,
  onSnapshotReceived,
}: UseOrganizerLanHubOptions): OrganizerLanHubState {
  const [peersState, setPeersState] = useState<ConnectedPeerInfo[]>([]);
  const [isListening, setIsListening] = useState(false);

  const onSnapshotReceivedRef = useRef(onSnapshotReceived);
  onSnapshotReceivedRef.current = onSnapshotReceived;

  // Active WebRTC connections keyed by peerId
  const connectionsRef = useRef<
    Map<
      string,
      {
        pc: RTCPeerConnection;
        dataChannel: RTCDataChannel | null;
        info: ConnectedPeerInfo;
        earlyCandidates: RTCIceCandidateInit[];
      }
    >
  >(new Map());

  // Version tracker to reject out-of-order or duplicate snapshots
  const latestVersionsRef = useRef<Map<string, number>>(new Map());

  const updatePeersList = useCallback(() => {
    const list: ConnectedPeerInfo[] = [];
    connectionsRef.current.forEach((conn) => {
      if (conn.dataChannel?.readyState === 'open') {
        list.push({ ...conn.info });
      }
    });
    setPeersState(list);
  }, []);

  useEffect(() => {
    if (
      !enabled ||
      !tournamentId ||
      typeof window === 'undefined' ||
      typeof window.RTCPeerConnection === 'undefined'
    ) {
      setIsListening(false);
      return;
    }

    const hostPeerId = `host_${tournamentId}_${hostSessionId}`;
    const activeConnections = connectionsRef.current;

    const announceHost = () => {
      console.log(`[Dartify LAN Hub] Host announce beacon for tournament: ${tournamentId} (${hostPeerId})`);
      void signaling.sendSignal<HostAnnouncePayload>('host_announce', {
        hostPeerId,
        tournamentId,
        timestamp: Date.now(),
      });
    };

    const signaling = createLanSignalingChannel(
      tournamentId,
      hostPeerId,
      handleIncomingSignal,
      announceHost
    );
    setIsListening(true);
    console.log(`[Dartify LAN Hub] Organizer LAN Hub active for tournament: ${tournamentId}`);

    async function handleIncomingSignal(signal: LanSignal) {
      const fromPeerId = signal.fromPeerId;
      if (fromPeerId === hostPeerId) return;

      switch (signal.type) {
        case 'peer_join': {
          const payload = signal.payload as PeerJoinPayload;
          if (payload.role !== 'scorer') return;

          // Replace any stale pre-refresh connection from the same station session
          for (const [otherPeerId, conn] of Array.from(connectionsRef.current.entries())) {
            if (otherPeerId !== fromPeerId && conn.info.stationSessionId === payload.stationSessionId) {
              cleanupPeer(otherPeerId);
            }
          }

          const existing = connectionsRef.current.get(fromPeerId);
          if (existing && isPeerActiveOrNegotiating(existing.pc, existing.dataChannel?.readyState)) {
            console.log(
              `[Dartify LAN Hub] Peer ${fromPeerId} join beacon ignored: connection already active/negotiating (ice=${existing.pc.iceConnectionState}, conn=${existing.pc.connectionState})`
            );
            return;
          }

          console.log(`[Dartify LAN Hub] Scorer joined: ${fromPeerId} (${payload.stationName || 'unnamed'})`);
          await initializeHostPeerConnection(fromPeerId, payload);
          break;
        }

        case 'answer': {
          const conn = connectionsRef.current.get(fromPeerId);
          if (!conn) return;
          const { sdp } = signal.payload as SdpPayload;
          console.log(`[Dartify LAN Hub] Received answer from scorer: ${fromPeerId}`);
          try {
            if (conn.pc.signalingState === 'have-local-offer') {
              await conn.pc.setRemoteDescription(new RTCSessionDescription(sdp));
              // Flush any early candidates that arrived before the remote description
              const early = [...conn.earlyCandidates];
              conn.earlyCandidates = [];
              for (const c of early) {
                try {
                  await conn.pc.addIceCandidate(c);
                } catch {
                  // Ignore candidate add failure
                }
              }
            }
          } catch (err) {
            console.warn('[Dartify LAN Hub] Failed to set remote answer:', err);
          }
          break;
        }

        case 'candidate': {
          const conn = connectionsRef.current.get(fromPeerId);
          if (!conn) return;
          const { candidate } = signal.payload as CandidatePayload;
          if (!candidate?.candidate) return;

          console.log(`[Dartify LAN Hub] Received candidate from scorer: ${fromPeerId}`, candidate.candidate);
          try {
            if (conn.pc.remoteDescription) {
              await conn.pc.addIceCandidate(candidate);
            } else {
              conn.earlyCandidates.push(candidate);
            }
          } catch {
            // Ignore candidate error
          }
          break;
        }

        case 'peer_leave': {
          console.log(`[Dartify LAN Hub] Peer left: ${fromPeerId}`);
          cleanupPeer(fromPeerId);
          break;
        }
      }
    }

    async function initializeHostPeerConnection(peerId: string, peerInfo: PeerJoinPayload) {
      cleanupPeer(peerId);

      const pc = new RTCPeerConnection(DEFAULT_RTC_CONFIGURATION);
      const dataChannel = pc.createDataChannel('dartify_lan_scores', {
        ordered: true,
      });

      const initialInfo: ConnectedPeerInfo = {
        peerId,
        stationSessionId: peerInfo.stationSessionId,
        stationName: peerInfo.stationName,
        boardNumber: peerInfo.boardNumber,
        matchId: peerInfo.matchId,
        rttMs: null,
        connectedAt: Date.now(),
        lastSeenAt: Date.now(),
      };

      connectionsRef.current.set(peerId, {
        pc,
        dataChannel,
        info: initialInfo,
        earlyCandidates: [],
      });

      pc.onicecandidate = (event) => {
        if (connectionsRef.current.get(peerId)?.pc !== pc) return;
        if (event.candidate) {
          console.log(`[Dartify LAN Hub] Gathered local host ICE candidate:`, event.candidate.candidate);
          void signaling.sendSignal<CandidatePayload>(
            'candidate',
            { candidate: serializeIceCandidate(event.candidate) },
            peerId
          );
        }
      };

      const handleStateChange = () => {
        if (connectionsRef.current.get(peerId)?.pc !== pc) return;
        const connState = pc.connectionState;
        const iceState = pc.iceConnectionState;
        console.log(`[Dartify LAN Hub] Peer ${peerId} state: connectionState=${connState}, iceConnectionState=${iceState}`);
        if (
          connState === 'disconnected' ||
          connState === 'failed' ||
          connState === 'closed' ||
          iceState === 'failed'
        ) {
          cleanupPeer(peerId);
        }
      };

      pc.onconnectionstatechange = handleStateChange;
      pc.oniceconnectionstatechange = handleStateChange;

      setupDataChannel(peerId, pc, dataChannel);

      try {
        const offer = await pc.createOffer();
        if (connectionsRef.current.get(peerId)?.pc !== pc) return;
        await pc.setLocalDescription(offer);
        if (connectionsRef.current.get(peerId)?.pc !== pc) return;

        await signaling.sendSignal<SdpPayload>('offer', { sdp: offer }, peerId);
      } catch (err) {
        if (connectionsRef.current.get(peerId)?.pc !== pc) return;
        console.warn('[LAN Hub] Failed to initiate peer offer:', err);
        cleanupPeer(peerId);
      }
    }

    function setupDataChannel(peerId: string, pc: RTCPeerConnection, dc: RTCDataChannel) {
      dc.onopen = () => {
        if (connectionsRef.current.get(peerId)?.pc !== pc) return;
        console.log(`[Dartify LAN Hub] DataChannel OPEN for peer: ${peerId}`);
        // Send welcoming handshake
        const welcome = createLanMessage('PEER_WELCOME', tournamentId, hostPeerId, {
          tournamentId,
          organizerSessionId: hostSessionId,
          serverTime: Date.now(),
        });
        dc.send(serializeLanMessage(welcome));
        updatePeersList();
      };

      dc.onclose = () => {
        if (connectionsRef.current.get(peerId)?.pc !== pc) return;
        console.log(`[Dartify LAN Hub] DataChannel closed for peer: ${peerId}`);
        cleanupPeer(peerId);
      };

      dc.onerror = (err) => {
        if (connectionsRef.current.get(peerId)?.pc !== pc) return;
        console.warn(`[Dartify LAN Hub] DataChannel error for peer ${peerId}:`, err);
        cleanupPeer(peerId);
      };

      dc.onmessage = (event) => {
        const message = parseLanMessage(event.data);
        if (!message) return;

        const conn = connectionsRef.current.get(peerId);
        if (conn) {
          conn.info.lastSeenAt = Date.now();
        }

        switch (message.type) {
          case 'PEER_HELLO': {
            const hello = message.payload as PeerHelloPayload;
            if (conn) {
              conn.info.stationSessionId = hello.stationSessionId;
              conn.info.stationName = hello.stationName;
              conn.info.boardNumber = hello.boardNumber;
              conn.info.boardId = hello.boardId;
              conn.info.matchId = hello.matchId;
              updatePeersList();
            }
            break;
          }

          case 'MATCH_SNAPSHOT': {
            const snapshot = message.payload as SyncSnapshotPayload;
            if (!snapshot || !snapshot.matchId) return;

            // Strict version monotonicity per match
            const currentVersion = latestVersionsRef.current.get(snapshot.matchId) ?? -1;
            if (snapshot.stationVersion > currentVersion) {
              latestVersionsRef.current.set(snapshot.matchId, snapshot.stationVersion);
              onSnapshotReceivedRef.current?.(snapshot);
            }

            // Always acknowledge receipt to sender
            const ack = createLanMessage<SnapshotAckPayload>(
              'SNAPSHOT_ACK',
              tournamentId,
              hostPeerId,
              {
                matchId: snapshot.matchId,
                stationVersion: snapshot.stationVersion,
                leaseEpoch: snapshot.leaseEpoch,
              }
            );
            if (dc.readyState === 'open') {
              dc.send(serializeLanMessage(ack));
            }
            break;
          }

          case 'HEARTBEAT_PING': {
            const ping = message.payload as HeartbeatPayload;
            const pong = createLanMessage<HeartbeatPayload>(
              'HEARTBEAT_PONG',
              tournamentId,
              hostPeerId,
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
            if (conn) {
              conn.info.rttMs = Math.max(1, Date.now() - pong.sentAt);
              updatePeersList();
            }
            break;
          }
        }
      };
    }

    function cleanupPeer(peerId: string) {
      const conn = connectionsRef.current.get(peerId);
      if (conn) {
        connectionsRef.current.delete(peerId);
        if (conn.dataChannel) {
          conn.dataChannel.onopen = null;
          conn.dataChannel.onclose = null;
          conn.dataChannel.onerror = null;
          conn.dataChannel.onmessage = null;
        }
        conn.pc.onicecandidate = null;
        conn.pc.onconnectionstatechange = null;
        conn.pc.oniceconnectionstatechange = null;
        try {
          conn.dataChannel?.close();
          conn.pc.close();
        } catch {
          // Ignore close error
        }
        updatePeersList();
      }
    }

    // Ping all connected peers every 4 seconds to measure latency and keep channel open
    const heartbeatTimer = setInterval(() => {
      connectionsRef.current.forEach((conn) => {
        if (conn.dataChannel?.readyState === 'open') {
          const ping = createLanMessage<HeartbeatPayload>(
            'HEARTBEAT_PING',
            tournamentId,
            hostPeerId,
            { sentAt: Date.now() }
          );
          conn.dataChannel.send(serializeLanMessage(ping));
        }
      });
    }, 4000);

    // Periodically announce host presence for late-arriving scorers
    const announceTimer = setInterval(announceHost, 5000);

    return () => {
      clearInterval(heartbeatTimer);
      clearInterval(announceTimer);
      signaling.close();
      activeConnections.forEach((conn) => {
        try {
          conn.dataChannel?.close();
          conn.pc.close();
        } catch {
          // Ignore
        }
      });
      activeConnections.clear();
      setIsListening(false);
      setPeersState([]);
    };
  }, [tournamentId, hostSessionId, enabled, updatePeersList]);

  return {
    isListening,
    connectedCount: peersState.length,
    peers: peersState,
  };
}
