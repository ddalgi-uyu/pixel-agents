import { describe, expect, it } from 'vitest';

import { bundleOf } from '../src/transport/bundleName.js';

describe('bundleOf', () => {
  it('finds the hashed bundle in a page or a script url', () => {
    expect(
      bundleOf('<script type="module" crossorigin src="./assets/index-BK2TTsND.js"></script>'),
    ).toBe('assets/index-BK2TTsND.js');
    expect(bundleOf('http://192.168.31.191:3100/assets/index-Ab_9-x.js')).toBe(
      'assets/index-Ab_9-x.js',
    );
  });

  it('is null for a dev server page', () => {
    expect(bundleOf('<script type="module" src="/src/main.tsx"></script>')).toBeNull();
  });
});
