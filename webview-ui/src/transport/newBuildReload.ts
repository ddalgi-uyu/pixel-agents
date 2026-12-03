/**
 * A tab left open across an office restart keeps running the code it loaded,
 * which can be out of step with the restarted server (it never finds its new
 * character, say). So after a reconnect the tab compares the page the office
 * serves now with its own, and reloads itself if the office has a newer build.
 * The pick (who you are, your name and look) is in sessionStorage and
 * survives the reload.
 */

import { bundleOf } from './bundleName.js';

/**
 * Reload when the office now serves a different bundle than this tab runs.
 * `busy()` true (unsaved layout edits) postpones it to the next reconnect.
 */
export async function reloadIfNewBuild(busy: () => boolean): Promise<boolean> {
  const mine = [...document.querySelectorAll('script[src]')]
    .map((s) => bundleOf((s as HTMLScriptElement).src))
    .find((b) => b !== null);
  if (!mine || busy()) return false;
  let served: string | null;
  try {
    const res = await fetch(window.location.href, { cache: 'no-store' });
    if (!res.ok) return false;
    served = bundleOf(await res.text());
  } catch {
    return false;
  }
  if (!served || served === mine) return false;
  console.log(`[Pixel Agents] The office was updated (${mine} → ${served}); reloading`);
  window.location.reload();
  return true;
}
