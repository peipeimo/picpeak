import { describe, it, expect } from 'vitest';
import { safeWebsiteUrl } from '../url';

describe('safeWebsiteUrl', () => {
  it('passes absolute http(s) URLs', () => {
    expect(safeWebsiteUrl('https://rachaelgphotography.pages.dev')).toBe('https://rachaelgphotography.pages.dev/');
    expect(safeWebsiteUrl('  http://studio.example/about  ')).toBe('http://studio.example/about');
  });

  it('means "no link" for empty, relative or non-http values', () => {
    for (const v of [undefined, null, '', '   ', 'studio.example', '/about', 'javascript:alert(1)', 'mailto:a@b.c', 'https://']) {
      expect(safeWebsiteUrl(v)).toBeUndefined();
    }
  });
});
