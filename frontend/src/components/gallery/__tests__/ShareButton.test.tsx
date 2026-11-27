/**
 * Gallery Share button: renders in every header style when the gallery has a
 * share path, never when sharing is off; on desktop it opens a menu (copy
 * link + apps) that always shares the gallery's own link; on a touch device
 * it hands the link to the phone's share sheet.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { HeaderStyleType } from '../../../types/theme.types';

import { GalleryLayout } from '../GalleryLayout';
import { ShareButton, buildShareTargets } from '../ShareButton';

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<typeof import('react-i18next')>('react-i18next');
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string, second?: any) => (typeof second === 'string' ? second : key),
      i18n: { language: 'en' },
    }),
  };
});

vi.mock('../../../contexts/ThemeContext', async () => {
  const actual = await vi.importActual<typeof import('../../../contexts/ThemeContext')>(
    '../../../contexts/ThemeContext'
  );
  return { ...actual, useTheme: () => ({ theme: {} }) };
});

vi.mock('../../../services/cms.service', () => ({
  cmsService: { getPublicPage: vi.fn().mockRejectedValue(new Error('no cms')) },
}));

const URL_ = 'https://photos.example.test/gallery/zztest-wedding/abc123';

const setTouch = (touch: boolean) => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (q: string) => ({ matches: touch && q === '(pointer: coarse)', media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }),
  });
};

afterEach(() => {
  vi.restoreAllMocks();
  delete (navigator as any).share;
});

const renderLayout = (headerStyle: HeaderStyleType, sharePath: string | null) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <GalleryLayout
          event={{ event_name: 'ZZTEST Wedding' }}
          headerStyle={headerStyle}
          showHeaderDownload
          onHeaderDownload={vi.fn()}
          sharePath={sharePath}
        >
          <div>photos</div>
        </GalleryLayout>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('GalleryLayout Share button', () => {
  it.each<HeaderStyleType>(['standard', 'minimal', 'hero', 'none', 'banner'])(
    'renders with headerStyle "%s" when the gallery has a share path',
    (headerStyle) => {
      const { unmount } = renderLayout(headerStyle, '/gallery/zztest-wedding/abc123');
      expect(screen.getAllByRole('button', { name: 'Share' }).length).toBeGreaterThan(0);
      unmount();
    }
  );

  it('is absent when sharing is off for the gallery', () => {
    renderLayout('standard', null);
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  });
});

describe('ShareButton', () => {
  it('builds app links that all carry the gallery link', () => {
    const targets = buildShareTargets(URL_, 'ZZTEST Wedding');
    expect(targets.map((t) => t.id)).toEqual(['email', 'whatsapp', 'facebook', 'x', 'threads']);
    for (const t of targets) expect(t.href).toContain(encodeURIComponent(URL_));
  });

  it('on desktop opens a menu, and Copy link copies the gallery link', async () => {
    setTouch(false);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<ShareButton url={URL_} title="ZZTEST Wedding" />);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /WhatsApp/ }).getAttribute('href')).toContain('wa.me');
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /Copy link/ }));
    });
    expect(writeText).toHaveBeenCalledWith(URL_);
    expect(screen.getByText('Link copied')).toBeTruthy();
  });

  it('closes the menu on Escape', () => {
    setTouch(false);
    render(<ShareButton url={URL_} title="ZZTEST Wedding" />);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('on a touch device uses the share sheet and shows no menu', async () => {
    setTouch(true);
    const share = vi.fn().mockResolvedValue(undefined);
    (navigator as any).share = share;
    render(<ShareButton url={URL_} title="ZZTEST Wedding" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    });
    expect(share).toHaveBeenCalledWith({ title: 'ZZTEST Wedding', url: URL_ });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('falls back to the menu when the share sheet fails', async () => {
    setTouch(true);
    (navigator as any).share = vi.fn().mockRejectedValue(Object.assign(new Error('nope'), { name: 'NotAllowedError' }));
    render(<ShareButton url={URL_} title="ZZTEST Wedding" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    });
    expect(screen.getByRole('menu')).toBeTruthy();
  });
});
