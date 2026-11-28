/**
 * Per-set links: `?set=<slug>-<id>` opens the gallery on that tab, and picking
 * a tab writes it back so the address bar is a shareable link to the set.
 */
import { describe, it, expect, beforeEach } from 'vitest';

import {
  findSetByKey,
  folderKey,
  readSetParam,
  writeFolderParam,
  writeSetParam,
} from '../folders';
import type { PhotoCategory } from '../../../types';

const cat = (over: Partial<PhotoCategory> & { id: number; slug: string }): PhotoCategory => ({
  name: over.slug,
  is_global: false,
  ...over,
});

const CATS = [
  cat({ id: 12, slug: 'ceremony' }),
  cat({ id: 13, slug: 'reception' }),
  cat({ id: 20, slug: 'selects', is_folder: true }),
];

describe('findSetByKey', () => {
  it('finds a tab by its key, and by id after a rename', () => {
    expect(findSetByKey(CATS, 'ceremony-12')?.id).toBe(12);
    expect(findSetByKey(CATS, 'old-name-13')?.id).toBe(13);
  });

  it('ignores folders, unknown keys and an empty param', () => {
    expect(findSetByKey(CATS, 'selects-20')).toBeNull();
    expect(findSetByKey(CATS, 'nope-99')).toBeNull();
    expect(findSetByKey(CATS, null)).toBeNull();
    expect(findSetByKey(undefined, 'ceremony-12')).toBeNull();
  });
});

describe('set param in the address bar', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/gallery/katie-seth/tok?admin_preview=1');
  });

  it('writes the tab key, keeps other params, and reads it back', () => {
    writeSetParam(folderKey(CATS[0]));
    expect(window.location.pathname).toBe('/gallery/katie-seth/tok');
    expect(new URLSearchParams(window.location.search).get('admin_preview')).toBe('1');
    expect(readSetParam()).toBe('ceremony-12');
  });

  it('adds no history entry when the tab does not change', () => {
    writeSetParam('ceremony-12');
    const before = window.history.length;
    writeSetParam('ceremony-12');
    expect(window.history.length).toBe(before);
  });

  it('removes the param for All Photos and when a folder opens', () => {
    writeSetParam('ceremony-12');
    writeSetParam(null);
    expect(readSetParam()).toBeNull();
    writeSetParam('reception-13');
    writeFolderParam('selects-20');
    expect(readSetParam()).toBeNull();
    expect(new URLSearchParams(window.location.search).get('folder')).toBe('selects-20');
  });
});
