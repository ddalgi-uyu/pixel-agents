import * as fs from 'fs';

import type { AgentStateStore } from './agentStateStore.js';
import {
  CONTEXT_SEED_TAIL_BYTES,
  DESK_VIEW_LINE_MAX_CHARS,
  DESK_VIEW_LOG_MAX_LINES,
  DESK_VIEW_MAX_LINES,
  DESK_VIEW_SEND_DELAY_MS,
} from './constants.js';
import type { DeskViewKind } from './providers/hook/claude/deskViewTools.js';
import {
  deskFocusOf,
  deskToolLine,
  splitLines,
  stripReadGutter,
} from './providers/hook/claude/deskViewTools.js';

/**
 * The desk view: what an agent is working on, drawn on the monitor at its desk
 * (and large when that monitor is clicked) — the file it edits or reads, the
 * command it runs with its output, the page it fetches; otherwise its session's
 * terminal log (prompts, replies, tool calls). Built from the agent's own
 * activity (its transcript; tool events for a hooks-only session), never from
 * anyone's screen. Code and command output: privileged sockets only.
 */

export interface DeskView {
  kind: DeskViewKind;
  title: string;
  lines: string[];
}

interface DeskState {
  /** The file / command / page being worked on; null = show the terminal log. */
  focus: {
    kind: Exclude<DeskViewKind, 'terminal'>;
    title: string;
    lines: string[];
    toolId: string;
  } | null;
  log: string[];
  timer: ReturnType<typeof setTimeout> | null;
}

const states = new Map<number, DeskState>();
const latest = new Map<number, DeskView>();

function stateOf(id: number): DeskState {
  let s = states.get(id);
  if (!s) {
    s = { focus: null, log: [], timer: null };
    states.set(id, s);
  }
  return s;
}

const clip = (l: string): string =>
  l.length > DESK_VIEW_LINE_MAX_CHARS ? `${l.slice(0, DESK_VIEW_LINE_MAX_CHARS - 1)}…` : l;

function pushLog(s: DeskState, lines: string[]): void {
  s.log.push(...lines.map(clip));
  if (s.log.length > DESK_VIEW_LOG_MAX_LINES)
    s.log.splice(0, s.log.length - DESK_VIEW_LOG_MAX_LINES);
}

function viewOf(s: DeskState): DeskView {
  if (s.focus) {
    // A command's output is read from its end; a file or page from its top.
    const all = s.focus.lines.map(clip);
    const lines =
      s.focus.kind === 'command'
        ? all.slice(-DESK_VIEW_MAX_LINES)
        : all.slice(0, DESK_VIEW_MAX_LINES);
    return { kind: s.focus.kind, title: s.focus.title, lines };
  }
  return { kind: 'terminal', title: 'Terminal', lines: s.log.slice(-DESK_VIEW_MAX_LINES) };
}

/** Send the agent's view soon (coalescing bursts of transcript lines). */
function schedule(id: number, agents: AgentStateStore): void {
  const s = stateOf(id);
  if (s.timer) return;
  s.timer = setTimeout(() => {
    s.timer = null;
    if (!agents.has(id)) {
      forgetDeskView(id);
      return;
    }
    const view = viewOf(s);
    const prev = latest.get(id);
    if (prev && JSON.stringify(prev) === JSON.stringify(view)) return;
    latest.set(id, view);
    agents.broadcast({ type: 'agentDeskView', id, ...view });
  }, DESK_VIEW_SEND_DELAY_MS);
}

function toolResultText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((b) =>
        b && typeof b === 'object' && typeof (b as { text?: unknown }).text === 'string'
          ? (b as { text: string }).text
          : '',
      )
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

/** A tool call started (transcript tool_use, or a hooks-only PreToolUse). */
export function deskToolStart(
  id: number,
  toolId: string,
  toolName: string,
  input: Record<string, unknown>,
  agents: AgentStateStore,
): void {
  const s = stateOf(id);
  pushLog(s, [`● ${deskToolLine(toolName, input)}`]);
  const focus = deskFocusOf(toolName, input);
  if (focus) s.focus = { ...focus, toolId };
  schedule(id, agents);
}

/** A tool call's result (transcript tool_result). */
export function deskToolResult(
  id: number,
  toolId: string,
  content: unknown,
  agents: AgentStateStore,
): void {
  const s = stateOf(id);
  const lines = splitLines(toolResultText(content).trimEnd());
  if (lines.length > 0) {
    pushLog(s, [
      `  ⎿  ${lines[0]}`,
      ...(lines.length > 1 ? [`     … +${lines.length - 1} lines`] : []),
    ]);
  }
  if (s.focus && s.focus.toolId === toolId) {
    if (s.focus.kind === 'file' && s.focus.lines.length === 0)
      s.focus.lines = stripReadGutter(lines);
    else if (s.focus.kind === 'command' || s.focus.kind === 'web') s.focus.lines = lines;
  }
  schedule(id, agents);
}

/** The agent wrote to the user (an assistant text block). */
export function deskAssistantText(id: number, text: string, agents: AgentStateStore): void {
  const lines = splitLines(text.trim());
  if (lines.length === 0) return;
  pushLog(stateOf(id), [`● ${lines[0]}`, ...lines.slice(1).map((l) => `  ${l}`)]);
  schedule(id, agents);
}

/** The user typed a prompt: a new turn, back to the terminal. */
export function deskUserPrompt(id: number, text: string, agents: AgentStateStore): void {
  const lines = splitLines(text.trim());
  if (lines.length === 0) return;
  const s = stateOf(id);
  pushLog(s, ['', `> ${lines[0]}`, ...lines.slice(1, 4).map((l) => `  ${l}`)]);
  s.focus = null;
  schedule(id, agents);
}

/** The turn ended: the screen goes back to the terminal (its last reply). */
export function deskTurnEnd(id: number, agents: AgentStateStore): void {
  const s = stateOf(id);
  if (s.focus === null) return;
  s.focus = null;
  schedule(id, agents);
}

export function forgetDeskView(id: number): void {
  const s = states.get(id);
  if (s?.timer) clearTimeout(s.timer);
  states.delete(id);
  latest.delete(id);
}

/** Every agent's current view, for a (re)connecting privileged office. */
export function latestDeskViews(): ReadonlyMap<number, DeskView> {
  return latest;
}

/**
 * Feed one parsed transcript record (Claude JSONL). Sub-agents' sidechain
 * records are skipped for a lead; a teammate's own transcript is all sidechain.
 */
export function deskFeedRecord(
  id: number,
  record: Record<string, unknown>,
  isTeammate: boolean,
  agents: AgentStateStore,
): void {
  if (record.isSidechain === true && !isTeammate) return;
  const message = record.message as { content?: unknown } | undefined;
  const content = message?.content ?? record.content;
  if (record.type === 'assistant' && Array.isArray(content)) {
    for (const b of content as Array<Record<string, unknown>>) {
      if (b.type === 'text' && typeof b.text === 'string') deskAssistantText(id, b.text, agents);
      else if (b.type === 'tool_use' && typeof b.id === 'string' && typeof b.name === 'string') {
        deskToolStart(id, b.id, b.name, (b.input as Record<string, unknown>) ?? {}, agents);
      }
    }
  } else if (record.type === 'user' && record.isMeta !== true) {
    if (typeof content === 'string') {
      // Slash-command and hook wrappers are not prompts the user typed.
      if (!content.startsWith('<')) deskUserPrompt(id, content, agents);
    } else if (Array.isArray(content)) {
      for (const b of content as Array<Record<string, unknown>>) {
        if (b.type === 'tool_result' && typeof b.tool_use_id === 'string') {
          deskToolResult(id, b.tool_use_id, b.content, agents);
        } else if (b.type === 'text' && typeof b.text === 'string' && !b.text.startsWith('<')) {
          deskUserPrompt(id, b.text, agents);
        }
      }
    }
  } else if (record.type === 'system' && record.subtype === 'turn_duration') {
    deskTurnEnd(id, agents);
  }
}

/**
 * An agent attached mid-session (restored or adopted: its transcript is read
 * from its end) starts with the transcript's tail, so its desk shows the
 * session so far instead of an empty terminal until its next move.
 */
export function seedDeskView(id: number, agents: AgentStateStore): void {
  const agent = agents.get(id);
  if (!agent || !agent.jsonlFile || agent.fileOffset === 0 || states.has(id)) return;
  let text: string;
  try {
    const size = fs.statSync(agent.jsonlFile).size;
    const start = Math.max(0, Math.min(agent.fileOffset, size) - CONTEXT_SEED_TAIL_BYTES);
    const length = Math.min(agent.fileOffset, size) - start;
    if (length <= 0) return;
    const fd = fs.openSync(agent.jsonlFile, 'r');
    try {
      const buf = Buffer.alloc(length);
      fs.readSync(fd, buf, 0, length, start);
      text = buf.toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
    // A mid-file start lands inside a record; drop that fragment.
    if (start > 0) text = text.slice(text.indexOf('\n') + 1);
  } catch {
    return; // unreadable: the desk fills in from the next transcript line
  }
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      deskFeedRecord(
        id,
        JSON.parse(line) as Record<string, unknown>,
        agent.leadAgentId !== undefined,
        agents,
      );
    } catch {
      // a torn or malformed line: skip it
    }
  }
}
