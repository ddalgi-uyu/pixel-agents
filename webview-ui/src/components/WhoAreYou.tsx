import { useState } from 'react';

import { useCast } from '../characters/castStore.js';
import { useT } from '../i18n.js';
import type { OfficeState } from '../office/engine/officeState.js';
import { CharacterMugShot } from './CharacterMugShot.js';

/**
 * Startup prompt (standalone browser): "Who are you?" — enter your name, pick
 * which working session is you and which cast character to look like, then
 * Confirm. Only confirmed (claimed) agents appear on the map, one per user.
 * Looks can be restyled later in the Characters view (bottom toolbar).
 */
export function WhoAreYou({
  agentIds,
  getOfficeState,
  onPick,
  onSkip,
}: {
  agentIds: number[];
  getOfficeState: () => OfficeState;
  onPick: (id: number, name: string, palette: number | null) => void;
  onSkip: () => void;
}): React.JSX.Element | null {
  const t = useT();
  const cast = useCast();
  const [name, setName] = useState('');
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [palette, setPalette] = useState<number | null>(null);
  const label = (id: number): string =>
    getOfficeState().characters.get(id)?.directoryName ?? `Agent ${id}`;

  const selectedSession = sessionId !== null && agentIds.includes(sessionId)
    ? sessionId
    : (agentIds[0] ?? null);

  const toggle: React.CSSProperties = {
    border: '2px solid var(--color-border)',
    borderRadius: 0,
    padding: '6px 12px',
    cursor: 'pointer',
    fontSize: 14,
  };

  return (
    <div
      className="bg-black/60"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        className="border-2 p-5"
        style={{
          background: 'var(--color-panel)',
          borderColor: 'var(--color-border)',
          boxShadow: '2px 2px 0px var(--color-bg-dark)',
          width: 'min(560px, 92vw)',
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
      >
        <div style={{ color: 'var(--color-text)', fontSize: 18, marginBottom: 4 }}>
          {t('whoAreYou')}
        </div>
        <div style={{ color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 14 }}>
          {t('pickYourCharacter')}
        </div>
        {agentIds.length === 0 && (
          <div style={{ color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 12 }}>
            {t('noAgentsYet')}
          </div>
        )}
        {agentIds.length > 0 && (
          <>
            <input
              value={name}
              maxLength={24}
              placeholder={t('yourName')}
              onChange={(e) => setName(e.target.value)}
              style={{
                display: 'block',
                width: '100%',
                boxSizing: 'border-box',
                marginBottom: 12,
                background: 'var(--color-bg-dark)',
                color: 'var(--color-text)',
                border: '2px solid var(--color-border)',
                borderRadius: 0,
                padding: '6px 8px',
                fontSize: 14,
              }}
            />
            {agentIds.length > 1 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {agentIds.map((id) => (
                  <button
                    key={id}
                    onClick={() => setSessionId(id)}
                    style={{
                      ...toggle,
                      background:
                        id === selectedSession ? 'var(--color-accent)' : 'var(--color-btn-bg)',
                      color:
                        id === selectedSession
                          ? 'var(--color-text-on-accent)'
                          : 'var(--color-text)',
                    }}
                  >
                    {label(id)}
                  </button>
                ))}
              </div>
            )}
            {/* Choose a look: the cast's characters as mug shots. */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {cast.profiles.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPalette(i === palette ? null : i)}
                  title={t('chooseLook')}
                  style={{
                    ...toggle,
                    padding: 3,
                    lineHeight: 0,
                    background:
                      i === palette ? 'var(--color-accent)' : 'var(--color-btn-bg)',
                  }}
                >
                  <CharacterMugShot palette={i} repeat={0} />
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => selectedSession !== null && onPick(selectedSession, name.trim(), palette)}
                disabled={selectedSession === null}
                style={{
                  ...toggle,
                  background: 'var(--color-accent)',
                  color: 'var(--color-text-on-accent)',
                  opacity: selectedSession === null ? 0.5 : 1,
                }}
              >
                {t('confirm')}
              </button>
              <button
                onClick={onSkip}
                style={{ ...toggle, background: 'var(--color-btn-bg)', color: 'var(--color-text-muted)' }}
              >
                {t('skip')}
              </button>
            </div>
          </>
        )}
        {agentIds.length === 0 && (
          <button
            onClick={onSkip}
            style={{ ...toggle, background: 'var(--color-btn-bg)', color: 'var(--color-text-muted)' }}
          >
            {t('skip')}
          </button>
        )}
      </div>
    </div>
  );
}
