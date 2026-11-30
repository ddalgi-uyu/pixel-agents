import { describe, expect, it } from 'vitest';

import {
  addPetCandidate,
  dropPetCandidate,
  latestPetWalks,
  parsePetWalk,
  recordPetWalk,
} from '../src/petSync.js';

function office() {
  const got: Array<Record<string, unknown>> = [];
  return { conn: {}, got, send: (m: Record<string, unknown>) => got.push(m) };
}

describe('petSync', () => {
  it('rejects malformed moves', () => {
    expect(parsePetWalk({ id: '', col: 1, row: 1 })).toBeNull();
    expect(parsePetWalk({ id: 'p', col: -1, row: 1 })).toBeNull();
    expect(parsePetWalk({ id: 'p', col: 1, row: 1, dir: 4 })).toBeNull();
    expect(parsePetWalk({ id: 'p', col: 1, row: 1, dir: 2, instant: true })).toEqual({
      id: 'p',
      col: 1,
      row: 1,
      dir: 2,
      instant: true,
    });
  });

  it('lets one office lead, relays only its moves, and hands the lead on', () => {
    const a = office();
    const b = office();
    addPetCandidate(a.conn, a.send);
    addPetCandidate(b.conn, b.send);
    expect(a.got.at(-1)).toEqual({ type: 'petLeader', lead: true });
    expect(b.got.at(-1)).toEqual({ type: 'petLeader', lead: false });

    expect(recordPetWalk(b.conn, { id: 'cat', col: 9, row: 9 })).toBe(false);
    expect(recordPetWalk(a.conn, { id: 'cat', col: 3, row: 4, dir: 1, instant: true })).toBe(true);
    // Kept for late joiners, without the one-off `instant`.
    expect(latestPetWalks()).toContainEqual({ id: 'cat', col: 3, row: 4, dir: 1 });

    dropPetCandidate(a.conn);
    expect(b.got.at(-1)).toEqual({ type: 'petLeader', lead: true });
    expect(recordPetWalk(b.conn, { id: 'cat', col: 5, row: 4 })).toBe(true);
    dropPetCandidate(b.conn);
  });
});
