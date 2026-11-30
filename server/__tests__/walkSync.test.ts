import { describe, expect, it } from 'vitest';

import type { AgentStateStore } from '../src/agentStateStore.js';
import {
  drivenAgentIds,
  dropWalkDriver,
  latestAgentWalks,
  parseAgentWalk,
  recordAgentWalk,
} from '../src/walkSync.js';

function fakeStore(ids: number[]) {
  const sent: Array<Record<string, unknown>> = [];
  const store = {
    has: (id: number) => ids.includes(id),
    broadcast: (m: Record<string, unknown>) => sent.push(m),
  } as unknown as AgentStateStore;
  return { store, sent };
}

describe('walkSync', () => {
  it('rejects malformed moves', () => {
    expect(parseAgentWalk({ id: 1, col: -1, row: 2 })).toBeNull();
    expect(parseAgentWalk({ id: 1, col: 1.5, row: 2 })).toBeNull();
    expect(parseAgentWalk({ id: 1, col: 1, row: 2, seatId: 7 })).toBeNull();
    expect(parseAgentWalk({ id: 1, col: 1, row: 2, seatId: 's' })).toEqual({
      id: 1,
      col: 1,
      row: 2,
      seatId: 's',
    });
  });

  it('relays a move, remembers it, and tracks its driver', () => {
    const { store, sent } = fakeStore([1, 2]);
    const a = {};
    expect(recordAgentWalk(a, { id: 1, col: 3, row: 4 }, store)).toBe(true);
    expect(sent.at(-1)).toEqual({ type: 'agentWalked', id: 1, col: 3, row: 4 });
    // The same driver moving again changes nothing about who drives.
    expect(recordAgentWalk(a, { id: 1, col: 5, row: 4, seatId: 'c' }, store)).toBe(false);
    expect(latestAgentWalks(store)).toContainEqual({ id: 1, col: 5, row: 4, seatId: 'c' });
    expect(drivenAgentIds(store)).toContain(1);

    // Switching characters frees the old one.
    expect(recordAgentWalk(a, { id: 2, col: 1, row: 1 }, store)).toBe(true);
    expect(drivenAgentIds(store)).not.toContain(1);

    // Closing the connection: nothing it drove is driven.
    expect(dropWalkDriver(a)).toBe(true);
    expect(drivenAgentIds(store)).toEqual([]);
    // Positions stay, for offices that connect later.
    expect(
      latestAgentWalks(store)
        .map((w) => w.id)
        .sort(),
    ).toEqual([1, 2]);
  });

  it('ignores moves for agents that are gone', () => {
    const { store, sent } = fakeStore([]);
    expect(recordAgentWalk({}, { id: 9, col: 1, row: 1 }, store)).toBe(false);
    expect(sent).toHaveLength(0);
  });
});
