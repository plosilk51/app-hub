import type { AppManifest } from '../core/app';

/** Renders a manifest's inline SVG icon (authored in this repo, so innerHTML is safe). */
export function AppIcon({ app, size = 44 }: { app: AppManifest; size?: number }) {
  return (
    <span
      className="hub-appicon"
      style={{ width: size, height: size, color: app.accentColor ?? 'var(--color-accent)' }}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: app.icon }}
    />
  );
}
