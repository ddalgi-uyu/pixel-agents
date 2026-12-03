/** The hashed bundle a page loads (`assets/index-<hash>.js`), or null (dev server). */
export function bundleOf(html: string): string | null {
  const m = /assets\/index-[\w-]+\.js/.exec(html);
  return m ? m[0] : null;
}
