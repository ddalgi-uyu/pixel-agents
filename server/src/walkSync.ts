import type { AgentStateStore } from './agentStateStore.js';

/**
 * Shared movement for a multi-user office. Every claimed character is moved by
 * ONE browser, its owner's: it reports each move it starts (`agentWalk`: a
 * click, a wander step, sitting down, standing up) and every office follows
 * the relayed `agentWalked`. The server keeps each character's latest move so
 * an office that connects later places it where everyone else sees it, and
 * knows which characters some browser is driving right now (`driven`): the
 * others hold still everywhere (desk when working, no wandering) until their
 * owner is back, so every office still shows the same thing.
 */

export interface AgentWalk {
  col: number;
  row: number;
  seatId?: string;
}

/** Bigger than any layout (MAX_COLS × MAX_ROWS is 64 × 64). */
const MAX_TILE = 256;
const MAX_SEAT_ID_LEN = 128;

const latest = new Map<number, AgentWalk>();
/** Which connection drives each character (the last one to move it). */
const driverOf = new Map<number, object>();

/** A move a client sent, checked; null when malformed. */
export function parseAgentWalk(
  msg: Record<string, unknown>,
): (AgentWalk & { id: number; instant?: boolean }) | null {
  const { id, col, row, seatId, instant } = msg;
  const tile = (v: unknown): v is number =>
    Number.isInteger(v) && (v as number) >= 0 && (v as number) < MAX_TILE;
  if (!Number.isInteger(id) || !tile(col) || !tile(row)) return null;
  if (seatId !== undefined && (typeof seatId !== 'string' || seatId.length > MAX_SEAT_ID_LEN)) {
    return null;
  }
  return {
    id: id as number,
    col,
    row,
    ...(seatId !== undefined ? { seatId } : {}),
    ...(instant === true ? { instant: true } : {}),
  };
}

/**
 * Record a move from `connection` and relay it to every office. Returns true
 * when the set of driven characters changed (the caller re-sends claimedAgents).
 */
export function recordAgentWalk(
  connection: object,
  walk: AgentWalk & { id: number; instant?: boolean },
  store: AgentStateStore,
): boolean {
  if (!store.has(walk.id)) return false;
  const { id, instant, ...move } = walk;
  latest.set(id, move);
  let changed = driverOf.get(id) !== connection;
  // One connection drives one character: switching characters frees the old one.
  for (const [other, conn] of driverOf) {
    if (other !== id && conn === connection) {
      driverOf.delete(other);
      changed = true;
    }
  }
  driverOf.set(id, connection);
  store.broadcast({ type: 'agentWalked', id, ...move, ...(instant ? { instant: true } : {}) });
  return changed;
}

/** A connection closed: the characters it drove hold still. True if any did. */
export function dropWalkDriver(connection: object): boolean {
  let changed = false;
  for (const [id, conn] of driverOf) {
    if (conn === connection) {
      driverOf.delete(id);
      changed = true;
    }
  }
  return changed;
}

/** Characters a connected browser is driving right now. */
export function drivenAgentIds(store: AgentStateStore): number[] {
  return [...driverOf.keys()].filter((id) => store.has(id));
}

/** Each character's latest move, for an office that just connected. */
export function latestAgentWalks(store: AgentStateStore): Array<AgentWalk & { id: number }> {
  return [...latest].filter(([id]) => store.has(id)).map(([id, move]) => ({ id, ...move }));
}
