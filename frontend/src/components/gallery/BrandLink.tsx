import React from 'react';

interface BrandLinkProps {
  // Already checked with safeWebsiteUrl; undefined renders the children bare.
  href?: string;
  className?: string;
  children: React.ReactNode;
}

// Wraps the studio logo / name so it opens the studio website in a new tab,
// as Pixieset galleries do. No website set: renders exactly what it wraps.
export const BrandLink: React.FC<BrandLinkProps> = ({ href, className, children }) =>
  href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`gallery-brand-link ${className || ''}`.trim()}
    >
      {children}
    </a>
  ) : (
    <>{children}</>
  );
