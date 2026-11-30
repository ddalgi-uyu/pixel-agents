import { useCallback, useRef, useState } from 'react';

import { SPEECH_EMOJI_COLUMNS, SPEECH_EMOJIS } from '../constants.js';
import { useDismiss } from '../hooks/useDismiss.js';
import { useT } from '../i18n.js';
import type { OfficeState } from '../office/engine/officeState.js';
import { isBrowserRuntime } from '../runtime.js';
import { transport } from '../transport/index.js';

const MAX_LEN = 200;

/**
 * A little chat box (standalone browser only): type a line and it pops as a
 * speech bubble above YOUR character. "You" is chosen once via the WhoAreYou
 * picker (App owns `meId`); the ⟳ button re-opens it.
 */
export function SpeechBar({
  meId,
  meName,
  getOfficeState,
  bottom,
  onChangeCharacter,
}: {
  meId: number | null;
  meName?: string | null;
  getOfficeState: () => OfficeState;
  /** CSS px from the viewport's bottom edge. */
  bottom: number;
  /** Shows an Edit button (phone: there is no toolbar to hold it). */
  onChangeCharacter?: () => void;
}): React.JSX.Element | null {
  const t = useT();
  const [text, setText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeEmoji = useCallback(() => setEmojiOpen(false), []);
  useDismiss(emojiOpen, rootRef, closeEmoji);

  /** Put an emoji in at the caret (replacing a selection), then keep typing. */
  const insertEmoji = useCallback(
    (emoji: string) => {
      const input = inputRef.current;
      const start = input?.selectionStart ?? text.length;
      const end = input?.selectionEnd ?? text.length;
      const next = (text.slice(0, start) + emoji + text.slice(end)).slice(0, MAX_LEN);
      setText(next);
      const caret = Math.min(start + emoji.length, next.length);
      requestAnimationFrame(() => {
        input?.focus();
        input?.setSelectionRange(caret, caret);
      });
    },
    [text],
  );

  const say = useCallback(() => {
    const t = text.trim();
    if (!t || meId === null) return;
    transport.send({ type: 'agentSay', id: meId, text: t.slice(0, MAX_LEN) });
    setText('');
  }, [text, meId]);

  if (!isBrowserRuntime || meId === null) return null;

  const myName = meName ?? getOfficeState().displayName(meId) ?? `Agent ${meId}`;
  const btn: React.CSSProperties = {
    background: 'var(--color-accent)',
    color: 'var(--color-text-on-accent)',
    border: '2px solid var(--color-border)',
    borderRadius: 0,
    padding: '4px 10px',
    cursor: 'pointer',
    fontSize: 13,
  };

  return (
    <div
      ref={rootRef}
      style={{
        position: 'fixed',
        left: '50%',
        bottom,
        transform: 'translateX(-50%)',
        maxWidth: 'calc(100vw - 16px)',
        zIndex: 50,
        display: 'flex',
        gap: 6,
        alignItems: 'center',
        background: 'var(--color-panel)',
        border: '2px solid var(--color-border)',
        boxShadow: '2px 2px 0px var(--color-bg-dark)',
        padding: 6,
      }}
    >
      <input
        ref={inputRef}
        value={text}
        maxLength={MAX_LEN}
        placeholder={`${t('sayAs')} ${myName}…`}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') say();
        }}
        style={{
          width: 'min(260px, 42vw)', // shrink on narrow windows
          background: 'var(--color-bg-dark)',
          color: 'var(--color-text)',
          border: '2px solid var(--color-border)',
          borderRadius: 0,
          padding: '4px 8px',
          fontSize: 13,
        }}
      />
      <button
        style={{ ...btn, background: 'var(--color-btn-bg)', padding: '2px 8px', fontSize: 18 }}
        title={t('emoji')}
        aria-label={t('emoji')}
        aria-expanded={emojiOpen}
        onClick={() => setEmojiOpen((o) => !o)}
      >
        😊
      </button>
      {emojiOpen && (
        <div
          role="listbox"
          aria-label={t('emoji')}
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 6px)',
            right: 0,
            display: 'grid',
            gridTemplateColumns: `repeat(${SPEECH_EMOJI_COLUMNS}, 36px)`,
            gap: 2,
            padding: 6,
            background: 'var(--color-panel)',
            border: '2px solid var(--color-border)',
            boxShadow: '2px 2px 0px var(--color-bg-dark)',
          }}
        >
          {SPEECH_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              role="option"
              aria-selected={false}
              onClick={() => insertEmoji(emoji)}
              style={{
                width: 36,
                height: 36,
                fontSize: 20,
                lineHeight: 1,
                background: 'transparent',
                border: 'none',
                borderRadius: 0,
                cursor: 'pointer',
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
      <button style={btn} onClick={say}>
        {t('say')}
      </button>
      {onChangeCharacter && (
        <button
          style={{ ...btn, background: 'var(--color-btn-bg)', color: 'var(--color-text)' }}
          title={t('changeCharacter')}
          onClick={onChangeCharacter}
        >
          ✎ {t('edit')}
        </button>
      )}
    </div>
  );
}
