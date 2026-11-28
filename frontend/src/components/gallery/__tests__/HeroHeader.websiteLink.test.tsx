/**
 * Studio website link on the cover: with branding_website_url set, the hero
 * logo and the studio name under it open the website in a new tab (as
 * Pixieset covers do). Without one the cover is unchanged: logo only, no link.
 */
import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

import { HeroHeader } from '../HeroHeader';
import type { Photo } from '../../../types';

vi.mock('../../../contexts/ThemeContext', () => ({
  useTheme: () => ({ theme: { gallerySettings: {} } }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../../../hooks/useLocalizedDate', () => ({
  useLocalizedDate: () => ({ format: (d: Date) => d.toISOString() }),
}));
vi.mock('../../common', () => ({
  AuthenticatedImage: () => <img data-testid="hero" alt="" />,
}));
vi.mock('../HeroDivider', () => ({ HeroDivider: () => null }));

const PHOTOS = [{
  id: 1,
  filename: 'IMG_1.jpg',
  url: '/api/gallery/x/photo/1',
  thumbnail_url: '/api/gallery/x/thumbnail/1',
  hero_url: '/api/gallery/x/hero/1',
  type: 'individual',
  size: 1,
  uploaded_at: '2026-01-01T00:00:00Z',
} as Photo];

const render = (props: Partial<React.ComponentProps<typeof HeroHeader>>) =>
  renderToString(<HeroHeader photos={PHOTOS} slug="x" eventLogo="/uploads/logos/logo.png" {...props} />);

describe('HeroHeader studio website link', () => {
  it('links the logo and shows the studio name when a website is set', () => {
    const html = render({ companyName: 'Rachael G. Photography', websiteUrl: 'https://rachaelgphotography.pages.dev' });
    expect(html).toMatch(/<a href="https:\/\/rachaelgphotography\.pages\.dev\/" target="_blank" rel="noopener noreferrer"[^>]*>\s*<img[^>]+alt="Rachael G\. Photography"/);
    expect(html).toContain('Rachael G. Photography</span></a>');
  });

  it('renders the logo bare, without the name, when no website is set', () => {
    const html = render({ companyName: 'Rachael G. Photography' });
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('gallery-brand-name');
    expect(html).toContain('alt="Rachael G. Photography"');
  });

  it('never links a non-http website value', () => {
    const html = render({ companyName: 'Studio', websiteUrl: 'javascript:alert(1)' });
    expect(html).not.toContain('<a ');
  });

  it('shows no logo at all when the cover logo is switched off', () => {
    const html = render({ companyName: 'Studio', websiteUrl: 'https://studio.example', heroLogoVisible: false });
    expect(html).not.toContain('studio.example');
  });
});
