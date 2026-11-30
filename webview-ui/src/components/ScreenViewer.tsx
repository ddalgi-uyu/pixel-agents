import { useEffect, useState } from 'react';

import { SCREEN_VIEWER_REFRESH_MS } from '../constants.js';
import { useT } from '../i18n.js';
import type { OfficeState } from '../office/engine/officeState.js';

/**
 * A character's live screen, shown large (opened by clicking the monitor on
 * its desk). Keeps refreshing while open as new frames arrive; closes on the
 * ×, Escape, or a click outside the picture.
 */
export function ScreenViewer({
  agentId,
  getOfficeState,
  onClose,
}: {
  agentId: number;
  getOfficeState: () => OfficeState;
  onClose: () => void;
}): React.JSX.Element | null {
  const t = useT();
  // OfficeState isn't reactive: re-read the character's screen on a timer.
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), SCREEN_VIEWER_REFRESH_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const ch = getOfficeState().characters.get(agentId);
  const image = ch?.screenImage;
  const who = getOfficeState().displayName(agentId) ?? `Agent ${agentId}`;
  const title = ch?.screenApp ? `${who} · ${ch.screenApp}` : who;

  return (
    <div
      className="bg-black/70"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--color-panel)',
          border: '2px solid var(--color-border)',
          boxShadow: '2px 2px 0px var(--color-bg-dark)',
          maxWidth: '96vw',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 6px 6px 10px',
            color: 'var(--color-text)',
            fontSize: 15,
          }}
        >
          <span
            style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {title}
          </span>
          <button
            onClick={onClose}
            aria-label={t('close')}
            style={{
              background: 'var(--color-btn-bg)',
              color: 'var(--color-text)',
              border: '2px solid var(--color-border)',
              borderRadius: 0,
              minWidth: 32,
              minHeight: 32,
              cursor: 'pointer',
              fontSize: 16,
            }}
          >
            ×
          </button>
        </div>
        {image ? (
          <img
            src={image}
            alt={title}
            style={{
              display: 'block',
              width: 'min(1280px, 94vw)',
              maxHeight: '82dvh',
              objectFit: 'contain',
              background: 'var(--color-bg-dark)',
            }}
          />
        ) : (
          <div style={{ padding: 24, color: 'var(--color-text-muted)', fontSize: 15 }}>
            {t('screenEnded')}
          </div>
        )}
      </div>
    </div>
  );
}
