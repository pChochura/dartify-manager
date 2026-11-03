import { describe, it, expect } from 'vitest';
import {
  createLanMessage,
  isLanMessage,
  serializeLanMessage,
  parseLanMessage,
  type PeerHelloPayload,
  type SnapshotAckPayload,
} from './protocol';
import type { SyncSnapshotPayload } from '@/domain/match/types';

describe('domain/lan/protocol', () => {
  it('creates valid LAN messages with protocol version 1 and current timestamp', () => {
    const payload: PeerHelloPayload = {
      stationSessionId: 'station-123',
      stationName: 'Board 1 iPad',
      boardNumber: 1,
    };
    const msg = createLanMessage('PEER_HELLO', 't-1', 'station-123', payload);

    expect(msg.protocolVersion).toBe(1);
    expect(msg.type).toBe('PEER_HELLO');
    expect(msg.tournamentId).toBe('t-1');
    expect(msg.senderId).toBe('station-123');
    expect(msg.payload).toEqual(payload);
    expect(msg.timestamp).toBeGreaterThan(0);
  });

  it('validates LAN message structure with isLanMessage', () => {
    const valid = createLanMessage('SNAPSHOT_ACK', 't-1', 'host-1', {
      matchId: 'm-1',
      stationVersion: 5,
      leaseEpoch: 1,
    } satisfies SnapshotAckPayload);

    expect(isLanMessage(valid)).toBe(true);
    expect(isLanMessage(null)).toBe(false);
    expect(isLanMessage({})).toBe(false);
    expect(isLanMessage({ type: 'UNKNOWN' })).toBe(false);
    expect(isLanMessage({ ...valid, protocolVersion: 2 })).toBe(false);
  });

  it('serializes and deserializes messages cleanly across strings and buffers', () => {
    const snapshotPayload: SyncSnapshotPayload = {
      matchId: 'm-1',
      tournamentId: 't-1',
      stationSessionId: 'station-1',
      stationVersion: 3,
      leaseEpoch: 1,
      status: 'in_progress',
      winnerId: null,
      currentLeg: 1,
      currentTurnPlayerId: 'p-1',
      currentThrowerSlot: 1,
      player1Score: 401,
      player2Score: 501,
      player1LegsWon: 0,
      player2LegsWon: 0,
      starterPlayerId: 'p-1',
      throws: [],
      isCompleted: false,
    };

    const original = createLanMessage('MATCH_SNAPSHOT', 't-1', 'station-1', snapshotPayload);
    const serialized = serializeLanMessage(original);
    const parsedFromString = parseLanMessage(serialized);

    expect(parsedFromString).toEqual(original);

    const buffer = new TextEncoder().encode(serialized).buffer;
    const parsedFromBuffer = parseLanMessage(buffer);

    expect(parsedFromBuffer).toEqual(original);
  });

  it('gracefully returns null for invalid JSON or corrupted buffers', () => {
    expect(parseLanMessage('{corrupted: json')).toBeNull();
    expect(parseLanMessage(new ArrayBuffer(0))).toBeNull();
  });
});
