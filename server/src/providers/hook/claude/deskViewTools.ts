import * as os from 'os';

/**
 * Claude-specific reading of tool calls for the desk view (server/src/deskView.ts):
 * what a tool is working ON (a file, a shell command, a web page) and the line
 * it adds to the session's terminal log. Everything Claude-named lives here.
 */

export type DeskViewKind = 'file' | 'command' | 'web' | 'terminal';

export interface DeskToolFocus {
  kind: Exclude<DeskViewKind, 'terminal'>;
  title: string;
  /** What the tool call itself shows (an edit's new text); its result may add more. */
  lines: string[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** A path as a person reads it: the home folder as ~. */
export function displayPath(p: string): string {
  const home = os.homedir();
  return home && p.startsWith(home) ? `~${p.slice(home.length)}` : p;
}

/** The thing a tool call works on, when it is something a screen can show. */
export function deskFocusOf(
  toolName: string,
  input: Record<string, unknown>,
): DeskToolFocus | null {
  switch (toolName) {
    case 'Edit':
      return {
        kind: 'file',
        title: displayPath(str(input.file_path)),
        lines: splitLines(str(input.new_string)),
      };
    case 'MultiEdit': {
      const edits = Array.isArray(input.edits)
        ? (input.edits as Array<Record<string, unknown>>)
        : [];
      const lines = edits.flatMap((e, i) => [
        ...(i > 0 ? ['…'] : []),
        ...splitLines(str(e.new_string)),
      ]);
      return { kind: 'file', title: displayPath(str(input.file_path)), lines };
    }
    case 'Write':
      return {
        kind: 'file',
        title: displayPath(str(input.file_path)),
        lines: splitLines(str(input.content)),
      };
    case 'NotebookEdit':
      return {
        kind: 'file',
        title: displayPath(str(input.notebook_path)),
        lines: splitLines(str(input.new_source)),
      };
    case 'Read':
      return { kind: 'file', title: displayPath(str(input.file_path)), lines: [] };
    case 'Bash':
      return { kind: 'command', title: str(input.command).split('\n')[0] ?? '', lines: [] };
    case 'WebFetch':
      return { kind: 'web', title: str(input.url), lines: [] };
    case 'WebSearch':
      return { kind: 'web', title: `Search: ${str(input.query)}`, lines: [] };
    default:
      return null;
  }
}

/** The terminal log line for a tool call: `Edit(~/src/app.ts)`, `Bash(npm test)`. */
export function deskToolLine(toolName: string, input: Record<string, unknown>): string {
  const arg =
    str(input.file_path) ||
    str(input.notebook_path) ||
    str(input.command).split('\n')[0] ||
    str(input.pattern) ||
    str(input.url) ||
    str(input.query) ||
    str(input.description) ||
    str(input.prompt).split('\n')[0];
  return arg ? `${toolName}(${displayPath(arg)})` : toolName;
}

/** A Read result's lines without Claude's `   12→` / `    12\t` line-number gutter. */
export function stripReadGutter(lines: string[]): string[] {
  return lines.map((l) => l.replace(/^\s*\d+(\t|→)/, ''));
}

export function splitLines(text: string): string[] {
  return text === '' ? [] : text.replace(/\r\n/g, '\n').split('\n');
}
