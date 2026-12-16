import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const entryFile = path.join(__dirname, 'src', 'main.js');
const outHtml = path.resolve(__dirname, '..', 'mcp', 'card.html');

const bundled = await esbuild.build({
  entryPoints: [entryFile],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
  target: ['es2022'],
});

const jsCode = bundled.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Finder Reveal</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg-card: var(--color-background-secondary, #f7f8fa);
      --bg-row: var(--color-background-primary, #ffffff);
      --bg-hover: var(--color-background-tertiary, #eef1f5);
      --text-main: var(--color-text-primary, #1a1d21);
      --text-sub: var(--color-text-secondary, #5f6875);
      --text-muted: var(--color-text-tertiary, #848e9c);
      --border: var(--color-border-primary, rgba(128, 136, 150, 0.24));
      --accent: var(--color-ring-primary, #2563eb);
      --ok: var(--color-text-success, #15803d);
      --err: var(--color-text-danger, #dc2626);
      --info: var(--color-text-info, #2563eb);
      --font: var(--font-sans, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif);
    }

    * { box-sizing: border-box; }

    html, body {
      margin: 0;
      padding: 0;
      background: transparent;
      color: var(--text-main);
      font-family: var(--font);
      font-size: 13px;
      line-height: 1.4;
      -webkit-font-smoothing: antialiased;
    }

    #root { padding: 2px; }

    .card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: clip;
    }

    .header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: var(--bg-card);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
    }

    .title-wrap {
      display: flex;
      align-items: baseline;
      gap: 8px;
      min-width: 0;
      flex: 1;
    }

    .title {
      font-weight: 600;
      font-size: 12.5px;
      color: var(--text-main);
      white-space: nowrap;
    }

    .note {
      font-size: 12px;
      color: var(--text-sub);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .hint {
      font-size: 11px;
      color: var(--text-muted);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .list { display: flex; flex-direction: column; }

    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 6px 10px 6px 8px;
      background: var(--bg-row);
      border-bottom: 1px solid var(--border);
      user-select: none;
      transition: background 120ms ease;
    }

    .row:last-child { border-bottom: none; }
    .row:hover { background: var(--bg-hover); }
    .row-selected { background: rgba(37, 99, 235, 0.08); }
    .row-missing { opacity: 0.72; }

    .row-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 1;
      padding: 4px 6px 4px 4px;
      border-radius: 7px;
      cursor: pointer;
    }

    .row-left:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: -1px;
    }

    .badge {
      flex-shrink: 0;
      min-width: 38px;
      height: 30px;
      padding: 0 6px;
      border-radius: 7px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.04em;
      background: rgba(59, 130, 246, 0.14);
      color: #2563eb;
    }

    .badge-video { background: rgba(168, 85, 247, 0.15); color: #9333ea; }
    .badge-image { background: rgba(16, 185, 129, 0.15); color: #059669; }
    .badge-audio { background: rgba(245, 158, 11, 0.16); color: #d97706; }
    .badge-folder { background: rgba(59, 130, 246, 0.16); color: #2563eb; }
    .badge-archive { background: rgba(234, 88, 12, 0.15); color: #ea580c; }
    .badge-doc { background: rgba(14, 165, 233, 0.15); color: #0284c7; }

    .info { min-width: 0; flex: 1; }

    .name-line {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .filename {
      font-weight: 600;
      font-size: 13px;
      color: var(--text-main);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .meta {
      margin-top: 2px;
      font-size: 11.5px;
      color: var(--text-sub);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .status {
      flex-shrink: 0;
      font-size: 11px;
      font-weight: 500;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(128, 128, 128, 0.12);
    }

    .status-ok { color: var(--ok); background: rgba(22, 163, 74, 0.12); }
    .status-error { color: var(--err); background: rgba(220, 38, 38, 0.12); }
    .status-info { color: var(--info); background: rgba(37, 99, 235, 0.12); }

    .actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .btn {
      appearance: none;
      border: 1px solid var(--border);
      border-radius: 7px;
      height: 27px;
      padding: 0 9px;
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      cursor: pointer;
      white-space: nowrap;
      transition: opacity 120ms ease, background 120ms ease, border-color 120ms ease;
    }

    .btn:active { transform: translateY(0.5px); }
    .btn-primary { background: var(--accent); border-color: var(--accent); color: #ffffff; }
    .btn-primary:hover { opacity: 0.9; }
    .btn-secondary { background: var(--bg-card); color: var(--text-main); }
    .btn-secondary:hover { background: var(--bg-hover); }
    .btn-active { background: rgba(37, 99, 235, 0.14); border-color: rgba(37, 99, 235, 0.45); color: var(--accent); }
    .btn-ghost { background: transparent; color: var(--text-sub); }
    .btn-ghost:hover { color: var(--text-main); background: var(--bg-hover); }
    .btn-xs { height: 24px; padding: 0 8px; font-size: 11px; border-radius: 6px; }
    .btn-icon { width: 27px; padding: 0; font-size: 14px; letter-spacing: 0; }

    .ico { width: 13px; height: 13px; flex-shrink: 0; }

    .ctx-menu {
      position: fixed;
      z-index: 999;
      min-width: 214px;
      max-height: calc(100vh - 12px);
      overflow-y: auto;
      padding: 4px;
      border-radius: 9px;
      background: var(--bg-row);
      border: 1px solid var(--border);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.08);
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .ctx-item {
      appearance: none;
      border: none;
      background: transparent;
      color: var(--text-main);
      font-family: inherit;
      font-size: 12px;
      height: 27px;
      padding: 0 9px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      cursor: pointer;
      text-align: left;
      width: 100%;
    }

    .ctx-item:hover {
      background: var(--accent);
      color: #ffffff;
    }

    .ctx-item:hover .ctx-kbd {
      color: rgba(255, 255, 255, 0.85);
    }

    .ctx-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ctx-kbd {
      font-size: 11px;
      color: var(--text-muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      flex-shrink: 0;
    }

    .ctx-sep {
      height: 1px;
      margin: 3px 6px;
      background: var(--border);
    }

    @media (max-width: 520px) {
      .row { flex-direction: column; align-items: stretch; }
      .actions { justify-content: flex-end; }
    }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="module">${jsCode}</script>
</body>
</html>
`;

await fs.writeFile(outHtml, html, 'utf8');
console.log(`Built ${outHtml} (${Buffer.byteLength(html, 'utf8')} bytes)`);
