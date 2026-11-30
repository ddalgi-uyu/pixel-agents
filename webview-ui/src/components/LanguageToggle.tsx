import { getLang, LANGS, setLang, useT } from '../i18n.js';
import { isBrowserRuntime } from '../runtime.js';

/** A small EN / 繁中 language switcher (standalone browser), drawn in the
 *  office's top bar (App's TopBar row, right of the zoom / menu buttons). */
export function LanguageToggle(): React.JSX.Element | null {
  useT(); // re-render when the language changes
  if (!isBrowserRuntime) return null;
  const cur = getLang();
  return (
    <div
      role="group"
      aria-label="Language"
      style={{
        display: 'flex',
        flexShrink: 0,
        border: '2px solid var(--color-border)',
        boxShadow: '2px 2px 0px var(--color-bg-dark)',
      }}
    >
      {LANGS.map((l) => (
        <button
          key={l.code}
          onClick={() => setLang(l.code)}
          aria-pressed={l.code === cur}
          style={{
            background: l.code === cur ? 'var(--color-accent)' : 'var(--color-panel)',
            color: l.code === cur ? 'var(--color-text-on-accent)' : 'var(--color-text)',
            border: 'none',
            borderRadius: 0,
            padding: '5px 10px',
            minHeight: 28,
            cursor: 'pointer',
            fontSize: 14,
          }}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
