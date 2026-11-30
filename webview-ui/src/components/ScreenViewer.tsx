import { useEffect, useState } from 'react';

import { DESK_VIEW_COLORS, DESK_VIEW_FONT, SCREEN_VIEWER_REFRESH_MS } from '../constants.js';
import { useT } from '../i18n.js';
import type { OfficeState } from '../office/engine/officeState.js';

/**
 * What an agent is working on, shown large and readable (opened by clicking
 * the monitor on its desk): the file, the command and its output, the page, or
 * its terminal log. Keeps updating while open; closes on the ×, Escape, or a
 * click outside it.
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
  const view = ch?.deskView;
  const who = getOfficeState().displayName(agentId) ?? `Agent ${agentId}`;
  const heading = view
    ? `${who} · ${view.kind === 'command' ? `$ ${view.title}` : view.title}`
    : who;
  const pal = DESK_VIEW_COLORS[view?.kind ?? 'terminal'];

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
            {heading}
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
        {view ? (
          <pre
            style={{
              margin: 0,
              width: 'min(1100px, 94vw)',
              height: 'min(640px, 78dvh)',
              overflow: 'auto',
              padding: 12,
              background: pal.bg,
              color: pal.text,
              fontFamily: DESK_VIEW_FONT,
              fontSize: 13,
              lineHeight: 1.45,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {view.lines.join('\n') || ' '}
          </pre>
        ) : (
          <div style={{ padding: 24, color: 'var(--color-text-muted)', fontSize: 15 }}>
            {t('screenEnded')}
          </div>
        )}
      </div>
    </div>
  );
}
