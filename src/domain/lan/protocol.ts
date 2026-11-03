import type { SyncSnapshotPayload } from '@/domain/match/types';

export type LanMessageType =
  | 'PEER_HELLO'
  | 'PEER_WELCOME'
  | 'MATCH_SNAPSHOT'
  | 'SNAPSHOT_ACK'
  | 'HEARTBEAT_PING'
  | 'HEARTBEAT_PONG';

export interface PeerHelloPayload {
  stationSessionId: string;
  stationName: string | null;
  boardNumber?: number | null;
  boardId?: string | null;
  matchId?: string | null;
}

export interface PeerWelcomePayload {
  tournamentId: string;
  organizerSessionId: string;
  serverTime: number;
}

export interface SnapshotAckPayload {
  matchId: string;
  stationVersion: number;
  leaseEpoch: number;
}

export interface HeartbeatPayload {
  sentAt: number;
  receivedAt?: number;
}

export interface LanMessage<T = unknown> {
  protocolVersion: 1;
  type: LanMessageType;
  tournamentId: string;
  senderId: string;
  timestamp: number;
  payload: T;
}

export type LanHelloMessage = LanMessage<PeerHelloPayload>;
export type LanWelcomeMessage = LanMessage<PeerWelcomePayload>;
export type LanSnapshotMessage = LanMessage<SyncSnapshotPayload>;
export type LanAckMessage = LanMessage<SnapshotAckPayload>;
export type LanHeartbeatMessage = LanMessage<HeartbeatPayload>;

export function createLanMessage<T>(
  type: LanMessageType,
  tournamentId: string,
  senderId: string,
  payload: T
): LanMessage<T> {
  return {
    protocolVersion: 1,
    type,
    tournamentId,
    senderId,
    timestamp: Date.now(),
    payload,
  };
}

export function isLanMessage(value: unknown): value is LanMessage {
  if (!value || typeof value !== 'object') return false;
  const msg = value as Record<string, unknown>;
  return (
    msg.protocolVersion === 1 &&
    typeof msg.type === 'string' &&
    typeof msg.tournamentId === 'string' &&
    typeof msg.senderId === 'string' &&
    typeof msg.timestamp === 'number' &&
    'payload' in msg
  );
}

export function serializeLanMessage<T>(message: LanMessage<T>): string {
  return JSON.stringify(message);
}

export function parseLanMessage(raw: string | ArrayBuffer): LanMessage | null {
  try {
    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
    const parsed = JSON.parse(text);
    return isLanMessage(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
