/**
 * Shared pets for a multi-user office. Pets wander at random, so if every
 * office decided for itself they'd be in different places for everyone. One
 * office leads instead: the server picks one privileged connection, tells it
 * `petLeader {lead: true}`, and relays each move it reports (`petWalk`) to the
 * others (`petWalked`). The latest move per pet is kept for offices that
 * connect later, and the lead passes on when the leader leaves.
 */

export interface PetMove {
  col: number;
  row: number;
  dir?: number;
}

type Send = (message: Record<string, unknown>) => void;

/** Bigger than any layout (MAX_COLS × MAX_ROWS is 64 × 64). */
const MAX_TILE = 256;
const MAX_PET_ID_LEN = 128;

/** Offices that may lead, in the order they connected. */
const candidates = new Map<object, Send>();
let leader: object | null = null;
const latest = new Map<string, PetMove>();

/** A privileged office connected: it leads if nobody does. */
export function addPetCandidate(connection: object, send: Send): void {
  candidates.set(connection, send);
  if (leader === null) leader = connection;
  send({ type: 'petLeader', lead: leader === connection });
}

/** An office closed: if it led, the next one (in connection order) takes over. */
export function dropPetCandidate(connection: object): void {
  candidates.delete(connection);
  if (leader !== connection) return;
  const next = candidates.entries().next();
  leader = next.done ? null : next.value[0];
  if (!next.done) next.value[1]({ type: 'petLeader', lead: true });
}

/** A move a client sent, checked; null when malformed. */
export function parsePetWalk(
  msg: Record<string, unknown>,
): (PetMove & { id: string; instant?: boolean }) | null {
  const { id, col, row, dir, instant } = msg;
  const tile = (v: unknown): v is number =>
    Number.isInteger(v) && (v as number) >= 0 && (v as number) < MAX_TILE;
  if (typeof id !== 'string' || id.length === 0 || id.length > MAX_PET_ID_LEN) return null;
  if (!tile(col) || !tile(row)) return null;
  if (
    dir !== undefined &&
    !(Number.isInteger(dir) && (dir as number) >= 0 && (dir as number) <= 3)
  ) {
    return null;
  }
  return {
    id,
    col,
    row,
    ...(dir !== undefined ? { dir: dir as number } : {}),
    ...(instant === true ? { instant: true } : {}),
  };
}

/** Record the leader's move; false (ignore it) when `connection` doesn't lead. */
export function recordPetWalk(
  connection: object,
  walk: PetMove & { id: string; instant?: boolean },
): boolean {
  if (connection !== leader) return false;
  const { id, instant: _instant, ...move } = walk;
  latest.set(id, move);
  return true;
}

/** Every pet's latest move, for an office that just connected. */
export function latestPetWalks(): Array<PetMove & { id: string }> {
  return [...latest].map(([id, move]) => ({ id, ...move }));
}
