import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AgentStateStore } from '../src/agentStateStore.js';
import { DESK_VIEW_SEND_DELAY_MS } from '../src/constants.js';
import { deskFeedRecord, forgetDeskView } from '../src/deskView.js';

function fakeStore() {
  const sent: Array<Record<string, unknown>> = [];
  const store = {
    has: () => true,
    broadcast: (m: Record<string, unknown>) => sent.push(m),
  } as unknown as AgentStateStore;
  return { store, sent, last: () => sent[sent.length - 1] };
}

const ID = 7;
const assistant = (content: unknown[]) => ({ type: 'assistant', message: { content } });
const user = (content: unknown) => ({ type: 'user', message: { content } });

describe('deskView', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    forgetDeskView(ID);
    vi.useRealTimers();
  });

  it('shows the file an Edit writes, then the terminal after the turn', () => {
    const { store, last } = fakeStore();
    deskFeedRecord(ID, user('fix the bug'), false, store);
    deskFeedRecord(
      ID,
      assistant([
        {
          type: 'tool_use',
          id: 't1',
          name: 'Edit',
          input: { file_path: '/x/app.ts', new_string: 'a\nb' },
        },
      ]),
      false,
      store,
    );
    vi.advanceTimersByTime(DESK_VIEW_SEND_DELAY_MS);
    expect(last()).toMatchObject({
      type: 'agentDeskView',
      id: ID,
      kind: 'file',
      title: '/x/app.ts',
      lines: ['a', 'b'],
    });

    deskFeedRecord(ID, assistant([{ type: 'text', text: 'Fixed it.' }]), false, store);
    deskFeedRecord(ID, { type: 'system', subtype: 'turn_duration' }, false, store);
    vi.advanceTimersByTime(DESK_VIEW_SEND_DELAY_MS);
    const view = last();
    expect(view).toMatchObject({ kind: 'terminal' });
    expect(view.lines).toEqual(['', '> fix the bug', '● Edit(/x/app.ts)', '● Fixed it.']);
  });

  it("shows a command's output when its result arrives", () => {
    const { store, last } = fakeStore();
    deskFeedRecord(
      ID,
      assistant([{ type: 'tool_use', id: 'b1', name: 'Bash', input: { command: 'npm test' } }]),
      false,
      store,
    );
    deskFeedRecord(
      ID,
      user([{ type: 'tool_result', tool_use_id: 'b1', content: 'ok 1\nok 2' }]),
      false,
      store,
    );
    vi.advanceTimersByTime(DESK_VIEW_SEND_DELAY_MS);
    expect(last()).toMatchObject({ kind: 'command', title: 'npm test', lines: ['ok 1', 'ok 2'] });
  });

  it("ignores a lead's sidechain (sub-agent) records", () => {
    const { store, sent } = fakeStore();
    deskFeedRecord(ID, { ...user('sub prompt'), isSidechain: true }, false, store);
    vi.advanceTimersByTime(DESK_VIEW_SEND_DELAY_MS);
    expect(sent).toHaveLength(0);
  });
});
