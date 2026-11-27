import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, Mail, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../common';

/**
 * Gallery "Share" button in the header, next to Download.
 *
 * It hands out the gallery's own link (the one the photographer sends the
 * client), so it adds no access anyone holding the link doesn't already have.
 * On a touch device it opens the phone's share sheet (every installed app:
 * Messages, WhatsApp, Messenger, Instagram…); elsewhere, or when the sheet is
 * unavailable, a small menu: copy link, email and the common social apps.
 */

interface ShareButtonProps {
  /** Absolute gallery URL to share. */
  url: string;
  /** Gallery title, used as the share text and email subject. */
  title: string;
}

type Target = { id: string; label: string; href: string };

export const buildShareTargets = (url: string, title: string): Target[] => {
  const u = encodeURIComponent(url);
  const text = encodeURIComponent(`${title} ${url}`);
  return [
    { id: 'email', label: 'Email', href: `mailto:?subject=${encodeURIComponent(title)}&body=${u}` },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${text}` },
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: 'x', label: 'X', href: `https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${u}` },
    { id: 'threads', label: 'Threads', href: `https://www.threads.net/intent/post?text=${text}` },
  ];
};

const isTouchDevice = () =>
  typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(pointer: coarse)').matches;

const copyText = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea fallback (http, older Safari)
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
};

export const ShareButton: React.FC<ShareButtonProps> = ({ url, title }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleClick = async () => {
    if (isTouchDevice() && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        // The guest closed the sheet: done. Anything else: show the menu.
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    setOpen((v) => !v);
  };

  const handleCopy = async () => {
    if (await copyText(url)) setCopied(true);
  };

  return (
    <div ref={wrapRef} className="relative">
      <Button
        variant="outline"
        size="sm"
        leftIcon={<Share2 className="w-4 h-4" />}
        onClick={handleClick}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('gallery.share', 'Share')}
        className="gallery-btn gallery-btn-share sm:min-w-0"
      >
        <span className="hidden sm:inline">{t('gallery.share', 'Share')}</span>
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-lg z-50 p-1 text-sm text-neutral-900 dark:text-neutral-100"
        >
          <div className="flex items-center gap-2 px-3 py-2 text-xs text-neutral-500 dark:text-neutral-400">
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate" title={url}>{url}</span>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={handleCopy}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? t('gallery.shareCopied', 'Link copied') : t('gallery.shareCopy', 'Copy link')}
          </button>
          {buildShareTargets(url, title).map((target) => (
            <a
              key={target.id}
              role="menuitem"
              href={target.href}
              target={target.id === 'email' ? undefined : '_blank'}
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              {target.id === 'email' ? <Mail className="w-4 h-4" /> : <Share2 className="w-4 h-4 opacity-60" />}
              {target.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
};
