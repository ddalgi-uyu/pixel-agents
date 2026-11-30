import type { AgentStateStore } from './agentStateStore.js';
import { runningClaudeSessionIds } from './providers/hook/claude/runningSessions.js';

/**
 * The agents whose session is running right now — the only ones a user may
 * pick as their character in the Who-are-you prompt.
 *
 * - A local session (it has a transcript on this machine) is live while its
 *   Claude Code process runs (`runningClaudeSessionIds`). Without that
 *   registry, it is live once it sent anything since this server started.
 * - A hooks-only session (a friend's machine reporting over the LAN) can't be
 *   checked for a process; it is live once its hooks reached this server.
 *   A clean exit (SessionEnd) removes the agent altogether.
 *
 * Agents only restored from the last run and silent since are not live.
 */
export function liveAgentIds(store: AgentStateStore): number[] {
  const running = runningClaudeSessionIds();
  const ids: number[] = [];
  for (const [id, agent] of store) {
    const heardFrom = agent.hookDelivered || agent.lastDataAt > 0;
    const live = agent.hooksOnly || running === null ? heardFrom : running.has(agent.sessionId);
    if (live) ids.push(id);
  }
  return ids.sort((a, b) => a - b);
}
