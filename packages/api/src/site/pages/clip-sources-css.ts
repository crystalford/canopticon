// The styles of /videos#sources (clip-sources.ts), kept apart so the
// stylesheet imports nothing that draws.
export const SOURCES_CSS = `
.vsrcs { margin-top: 56px; padding-top: 8px; border-top: 1px solid var(--rule); }
.vsrcs-d { color: var(--muted); font-size: var(--t-sm); margin: 4px 0 8px; max-width: 62ch; }
.vsrcs-g { font-size: var(--t-md); font-weight: 650; margin: 28px 0 12px; }
.vsrc-grid { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
.vsrc { background: var(--card); border: 1px solid var(--rule); border-radius: 14px; padding: 16px 16px 14px; display: flex; flex-direction: column; gap: 8px; }
.vsrc-h { display: flex; align-items: center; gap: 12px; }
.vsrc-h h3 { font-size: var(--t-ui); font-weight: 650; line-height: 1.25; margin: 0; }
.vsrc p { margin: 0; font-size: var(--t-sm); line-height: 1.5; }
.vsrc .vsrc-t { color: var(--muted); }
.vsrc .vsrc-l { margin-top: auto; padding-top: 4px; display: flex; flex-wrap: wrap; gap: 4px 14px; }
.vsrc .vsrc-l a { color: var(--cobalt-ink); }
`;
