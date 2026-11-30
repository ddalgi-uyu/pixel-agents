import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/**
 * Session ids of the Claude Code processes running on THIS machine.
 *
 * Claude Code keeps one `~/.claude/sessions/<pid>.json` per running
 * interactive process (`{ pid, sessionId, ... }`). An entry whose pid is gone
 * is a crashed process's leftover and is skipped. Returns `null` when the
 * registry doesn't exist (an older CLI that doesn't write it): the caller
 * then can't tell running from dead for local sessions.
 */
export function runningClaudeSessionIds(): Set<string> | null {
  const dir = path.join(os.homedir(), '.claude', 'sessions');
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return null;
  }
  const ids = new Set<string>();
  for (const name of names) {
    if (!/^\d+\.json$/.test(name)) continue;
    try {
      const entry = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) as {
        pid?: unknown;
        sessionId?: unknown;
      };
      if (typeof entry.pid !== 'number' || typeof entry.sessionId !== 'string') continue;
      if (!pidAlive(entry.pid)) continue;
      ids.add(entry.sessionId);
    } catch {
      // Half-written or unreadable entry: skip it this round.
    }
  }
  return ids;
}

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM: the process exists but belongs to someone else.
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}
