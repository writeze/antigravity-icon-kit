import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const root = document.getElementById('root');
const app = new App({ name: 'Finder Reveal', version: '0.7.2' }, {});

const I18N = {
  zh: {
    defaultTitle: '本地文件',
    defaultTitlePlural: (n) => `本地文件 (${n})`,
    loading: '正在读取文件信息...',
    empty: '没有可显示的文件',
    hint: '双击访达 · 空格预览 · 右键更多',
    rowTitle: '单击选中（空格预览 / ⇧⌘C 复制文件 / ⌘C 复制路径），双击定位访达，右键打开菜单',
    finder: '访达',
    finderTitle: '在 macOS 访达中显示并选中 (Enter)',
    preview: '预览',
    previewTitle: '在空余位置打开独立悬浮预览，支持拖拽分享 (Space)',
    open: '打开',
    openTitle: '用系统默认应用打开',
    copyPath: '复制路径',
    copyPathTitle: '复制完整路径 (⌘C)',
    copyFile: '复制文件',
    copyFileTitle: '复制为系统文件对象，可直接 ⌘V 发微信 / 访达 (⇧⌘C)',
    copyFileAllTitle: '复制全部文件对象，可直接 ⌘V 批量粘贴分享',
    copyAll: '复制全部',
    copyAllTitle: '复制卡片中全部绝对路径',
    copyIndex: '复制索引',
    copyIndexTitle: '以 [本地文件索引] 格式复制路径（0 B 上传）',
    menuCopyFile: '复制文件（⌘V 分享）',
    menuCopyPath: '复制路径',
    menuCopyIndex: '复制路径索引',
    menuQuickLook: '快速查看（含拖拽分享）',
    menuReveal: '在访达中显示',
    menuOpen: '用默认应用打开',
    busyReveal: '正在打开访达...',
    busyPreview: '正在打开预览...',
    busyOpen: '正在打开...',
    busyCopy: '正在复制...',
    busyCopyFile: '正在复制文件...',
    busyBulkAll: '正在复制全部路径...',
    busyBulkIndex: '正在复制索引...',
    okReveal: '已在访达中定位',
    okPreview: '已打开快速查看',
    okOpen: '已用默认应用打开',
    okCopy: '已复制路径',
    okCopyFile: '已复制文件（可直接 ⌘V）',
    okBulkAll: (n) => `已复制 ${n} 条路径`,
    okBulkIndex: '已复制路径索引',
    errAction: '操作失败',
    errCopy: '复制失败',
    errCall: '调用失败',
  },
  en: {
    defaultTitle: 'Local File',
    defaultTitlePlural: (n) => `Local Files (${n})`,
    loading: 'Reading file metadata...',
    empty: 'No files to display',
    hint: 'Double-click Finder · Space preview · Right-click menu',
    rowTitle: 'Click to select (Space: preview, ⇧⌘C: copy file, ⌘C: copy path) · Double-click Finder · Right-click for menu',
    finder: 'Finder',
    finderTitle: 'Reveal in macOS Finder (Enter)',
    preview: 'Quick Look',
    previewTitle: 'Open floating Quick Look in free screen space with drag-to-share (Space)',
    open: 'Open',
    openTitle: 'Open with default macOS app',
    copyPath: 'Copy Path',
    copyPathTitle: 'Copy absolute path (⌘C)',
    copyFile: 'Copy File',
    copyFileTitle: 'Copy as macOS file object to paste directly via ⌘V (⇧⌘C)',
    copyFileAllTitle: 'Copy all files as macOS file objects (⌘V to share)',
    copyAll: 'Copy All',
    copyAllTitle: 'Copy all absolute paths',
    copyIndex: 'Copy Index',
    copyIndexTitle: 'Copy as zero-upload [Local File Index]',
    menuCopyFile: 'Copy File (⌘V to share)',
    menuCopyPath: 'Copy Path',
    menuCopyIndex: 'Copy Path Index',
    menuQuickLook: 'Quick Look (Drag to Share)',
    menuReveal: 'Reveal in Finder',
    menuOpen: 'Open with Default App',
    busyReveal: 'Opening Finder...',
    busyPreview: 'Opening Quick Look...',
    busyOpen: 'Opening...',
    busyCopy: 'Copying...',
    busyCopyFile: 'Copying file...',
    busyBulkAll: 'Copying all paths...',
    busyBulkIndex: 'Copying path index...',
    okReveal: 'Revealed in Finder',
    okPreview: 'Quick Look open',
    okOpen: 'Opened with default app',
    okCopy: 'Path copied',
    okCopyFile: 'File copied (⌘V to paste)',
    okBulkAll: (n) => `Copied ${n} paths`,
    okBulkIndex: 'Path index copied',
    errAction: 'Action failed',
    errCopy: 'Copy failed',
    errCall: 'Call failed',
  },
};

function detectBrowserLang() {
  const nav = (navigator.language || '').toLowerCase();
  return nav.startsWith('zh') ? 'zh' : 'en';
}

let activeLang = detectBrowserLang();
const tr = () => I18N[activeLang] || I18N.en;

let currentState = {
  loading: true,
  title: tr().defaultTitle,
  note: '',
  files: [],
};

let selectedIdx = 0;
let activeQlPath = null;
let contextMenu = null; // { idx, x, y }
const rowStatus = new Map();
const statusTimers = new Map();
let headerStatus = null;
let headerStatusTimer = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBadgeText(file) {
  if (file.isDirectory) return 'DIR';
  if (file.ext) return file.ext.slice(0, 4);
  return 'FILE';
}

function toFileUri(absPath) {
  return 'file://' + encodeURI(String(absPath || '')).replace(/#/g, '%23').replace(/\?/g, '%3F');
}

function guessMime(ext) {
  const e = String(ext || '').toLowerCase();
  const map = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    pdf: 'application/pdf',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    zip: 'application/zip',
    md: 'text/markdown',
    txt: 'text/plain',
    json: 'application/json',
  };
  return map[e] || 'application/octet-stream';
}

function closeContextMenu(shouldRender = true) {
  if (!contextMenu) return;
  contextMenu = null;
  if (shouldRender) render();
}

function setRowStatus(filePath, text, tone = 'ok', autoClearMs = 2600) {
  if (statusTimers.has(filePath)) {
    clearTimeout(statusTimers.get(filePath));
    statusTimers.delete(filePath);
  }
  rowStatus.set(filePath, { text, tone });
  render();
  if (autoClearMs > 0) {
    const timer = setTimeout(() => {
      rowStatus.delete(filePath);
      statusTimers.delete(filePath);
      render();
    }, autoClearMs);
    statusTimers.set(filePath, timer);
  }
}

function setHeaderStatus(text, tone = 'ok', autoClearMs = 2600) {
  if (headerStatusTimer) {
    clearTimeout(headerStatusTimer);
    headerStatusTimer = null;
  }
  headerStatus = { text, tone };
  render();
  if (autoClearMs > 0) {
    headerStatusTimer = setTimeout(() => {
      headerStatus = null;
      headerStatusTimer = null;
      render();
    }, autoClearMs);
  }
}

async function runBulkCopy(mode, files) {
  const L = tr();
  const paths = files.map((f) => f.path).filter(Boolean);
  if (paths.length === 0) return;
  setHeaderStatus(mode === 'index' ? L.busyBulkIndex : L.busyBulkAll, 'info', 0);
  try {
    const res = await app.callServerTool({
      name: 'copy_all_paths',
      arguments: { paths, mode },
    });
    const payload = res?.structuredContent || {};
    if (res?.isError || payload.ok === false) {
      const msg =
        payload.error ||
        res?.content?.find((c) => c.type === 'text')?.text ||
        L.errCopy;
      setHeaderStatus(msg, 'error', 3600);
      return;
    }
    setHeaderStatus(
      payload.message || (mode === 'index' ? L.okBulkIndex : L.okBulkAll(paths.length)),
      'ok',
    );
  } catch (err) {
    if (mode === 'plain' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(paths.join('\n'));
        setHeaderStatus(L.okBulkAll(paths.length), 'ok');
        return;
      } catch {
        // ignore fallback failure
      }
    }
    const msg = err instanceof Error ? err.message : L.errCall;
    setHeaderStatus(msg, 'error', 3600);
  }
}

async function runBulkCopyFiles(files) {
  const L = tr();
  const paths = files.filter((f) => f.exists && f.path).map((f) => f.path);
  if (paths.length === 0) return;
  setHeaderStatus(L.busyCopyFile, 'info', 0);
  try {
    const res = await app.callServerTool({
      name: 'copy_file',
      arguments: { paths },
    });
    const payload = res?.structuredContent || {};
    if (res?.isError || payload.ok === false) {
      const msg =
        payload.error ||
        res?.content?.find((c) => c.type === 'text')?.text ||
        L.errCopy;
      setHeaderStatus(msg, 'error', 3600);
      return;
    }
    setHeaderStatus(payload.message || L.okCopyFile, 'ok');
  } catch (err) {
    const msg = err instanceof Error ? err.message : L.errCall;
    setHeaderStatus(msg, 'error', 3600);
  }
}

async function closeQuickLook() {
  if (!activeQlPath) return;
  const prevPath = activeQlPath;
  activeQlPath = null;
  render();
  try {
    await app.callServerTool({ name: 'close_quick_look', arguments: {} });
    setRowStatus(prevPath, activeLang === 'zh' ? '已关闭快速查看' : 'Closed Quick Look', 'info', 1600);
  } catch {
    // ignore
  }
}

async function runAction(action, file, extraArgs = {}) {
  const L = tr();
  const filePath = file.path;
  if (!filePath) return;

  const busyLabel =
    action === 'reveal_in_finder'
      ? L.busyReveal
      : action === 'quick_look'
        ? L.busyPreview
        : action === 'open_file'
          ? L.busyOpen
          : action === 'copy_file'
            ? L.busyCopyFile
            : L.busyCopy;
  setRowStatus(filePath, busyLabel, 'info', 0);

  try {
    const toolArgs =
      action === 'copy_index_single'
        ? { paths: [filePath], mode: 'index' }
        : { path: filePath, ...extraArgs };
    const toolName = action === 'copy_index_single' ? 'copy_all_paths' : action;

    const res = await app.callServerTool({
      name: toolName,
      arguments: toolArgs,
    });

    const payload = res?.structuredContent || {};
    if (res?.isError || payload.ok === false) {
      const msg =
        payload.error ||
        res?.content?.find((c) => c.type === 'text')?.text ||
        L.errAction;
      setRowStatus(filePath, msg, 'error', 4000);
      return;
    }

    if (action === 'reveal_in_finder') {
      setRowStatus(filePath, payload.message || L.okReveal, 'ok');
    } else if (action === 'quick_look') {
      activeQlPath = payload.open ? filePath : null;
      setRowStatus(filePath, payload.message || L.okPreview, payload.open ? 'ok' : 'info', 1800);
    } else if (action === 'open_file') {
      setRowStatus(filePath, L.okOpen, 'ok');
    } else if (action === 'copy_file') {
      setRowStatus(filePath, payload.message || L.okCopyFile, 'ok');
    } else if (action === 'copy_index_single') {
      setRowStatus(filePath, payload.message || L.okBulkIndex, 'ok');
    } else if (action === 'copy_path') {
      setRowStatus(filePath, L.okCopy, 'ok');
    }
  } catch (err) {
    if (action === 'copy_path' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(filePath);
        setRowStatus(filePath, L.okCopy, 'ok');
        return;
      } catch {
        // ignore fallback failure
      }
    }
    const msg = err instanceof Error ? err.message : L.errCall;
    setRowStatus(filePath, msg, 'error', 4000);
  }
}

function renderContextMenu(files) {
  if (!contextMenu) return '';
  const file = files[contextMenu.idx];
  if (!file) return '';
  const L = tr();

  const items = [];
  if (file.exists) {
    items.push({ action: 'copy_file', label: L.menuCopyFile, kbd: '⇧⌘C' });
  }
  items.push({ action: 'copy_path', label: L.menuCopyPath, kbd: '⌘C' });
  items.push({ action: 'copy_index_single', label: L.menuCopyIndex, kbd: '' });
  items.push({ sep: true });
  if (file.exists && !file.isDirectory) {
    items.push({ action: 'quick_look', label: L.menuQuickLook, kbd: 'Space' });
  }
  items.push({ action: 'reveal_in_finder', label: L.menuReveal, kbd: '↵' });
  if (file.exists && file.openAllowed && !file.isDirectory) {
    items.push({ action: 'open_file', label: L.menuOpen, kbd: '' });
  }

  const menuW = 224;
  const estH = items.reduce((acc, it) => acc + (it.sep ? 9 : 28), 10);
  const vw = window.innerWidth || 640;
  const vh = window.innerHeight || 220;
  const left = Math.max(6, Math.min(contextMenu.x, vw - menuW - 8));
  const top = Math.max(6, Math.min(contextMenu.y, Math.max(6, vh - estH - 8)));

  const itemsHtml = items
    .map((it) => {
      if (it.sep) return '<div class="ctx-sep"></div>';
      return `
        <button type="button" class="ctx-item" data-ctx-action="${escapeHtml(it.action)}">
          <span class="ctx-label">${escapeHtml(it.label)}</span>
          ${it.kbd ? `<span class="ctx-kbd">${escapeHtml(it.kbd)}</span>` : ''}
        </button>
      `;
    })
    .join('');

  return `
    <div class="ctx-menu" style="left:${left}px;top:${top}px;" role="menu">
      ${itemsHtml}
    </div>
  `;
}

function render() {
  if (!root) return;
  const L = tr();

  if (currentState.loading) {
    root.innerHTML = `
      <div class="card">
        <div class="header">
          <div class="title-wrap">
            <span class="title">${escapeHtml(currentState.title)}</span>
          </div>
          <span class="hint">${escapeHtml(L.loading)}</span>
        </div>
      </div>
    `;
    return;
  }

  const files = Array.isArray(currentState.files) ? currentState.files : [];
  if (files.length === 0) {
    root.innerHTML = `
      <div class="card">
        <div class="header">
          <span class="title">${escapeHtml(currentState.title)}</span>
          <span class="hint">${escapeHtml(L.empty)}</span>
        </div>
      </div>
    `;
    return;
  }

  if (selectedIdx >= files.length) selectedIdx = files.length - 1;
  if (selectedIdx < 0) selectedIdx = 0;

  const existingFiles = files.filter((f) => f.exists);

  const rowsHtml = files
    .map((file, idx) => {
      const badge = getBadgeText(file);
      const status = rowStatus.get(file.path);
      const statusHtml = status
        ? `<span class="status status-${escapeHtml(status.tone)}">${escapeHtml(status.text)}</span>`
        : '';
      const metaParts = [];
      if (file.sizeLabel) metaParts.push(file.sizeLabel);
      if (file.shortDir) metaParts.push(file.shortDir);
      const metaText = metaParts.join(' · ');

      const isQlOpen = activeQlPath && activeQlPath === file.path;
      const previewBtnHtml =
        file.exists && !file.isDirectory
          ? `<button type="button" class="btn ${isQlOpen ? 'btn-active' : 'btn-secondary'}" data-action="quick_look" data-idx="${idx}" title="${escapeHtml(L.previewTitle)}">${escapeHtml(L.preview)}</button>`
          : '';

      const openBtnHtml =
        file.exists && file.openAllowed && !file.isDirectory
          ? `<button type="button" class="btn btn-secondary" data-action="open_file" data-idx="${idx}" title="${escapeHtml(L.openTitle)}">${escapeHtml(L.open)}</button>`
          : '';

      const selCls = idx === selectedIdx && files.length > 0 ? 'row-selected' : '';
      const draggableAttr = file.exists ? 'draggable="true"' : '';

      return `
        <div class="row ${file.exists ? '' : 'row-missing'} ${selCls}" data-idx="${idx}" tabindex="0" ${draggableAttr} title="${escapeHtml(L.rowTitle)}">
          <div class="row-left">
            <div class="badge badge-${escapeHtml(file.kind || 'file')}">${escapeHtml(badge)}</div>
            <div class="info">
              <div class="name-line">
                <span class="filename" title="${escapeHtml(file.path)}">${escapeHtml(file.name)}</span>
                ${statusHtml}
              </div>
              <div class="meta" title="${escapeHtml(file.path)}">${escapeHtml(metaText)}</div>
            </div>
          </div>
          <div class="actions">
            <button type="button" class="btn btn-primary" data-action="reveal_in_finder" data-idx="${idx}" title="${escapeHtml(L.finderTitle)}">
              <svg class="ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3.05a1.5 1.5 0 0 1 1.15.54l.85 1.02c.19.23.47.36.77.36h3.18A1.5 1.5 0 0 1 14 6.42v5.08A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5v-7Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>
              </svg>
              <span>${escapeHtml(L.finder)}</span>
            </button>
            ${previewBtnHtml}
            ${openBtnHtml}
            <button type="button" class="btn btn-ghost" data-action="copy_path" data-idx="${idx}" title="${escapeHtml(L.copyPathTitle)}">${escapeHtml(L.copyPath)}</button>
          </div>
        </div>
      `;
    })
    .join('');

  const headerStatusHtml = headerStatus
    ? `<span class="status status-${escapeHtml(headerStatus.tone)}">${escapeHtml(headerStatus.text)}</span>`
    : '';

  const copyFileHeaderBtn =
    existingFiles.length > 0
      ? `<button type="button" class="btn btn-xs btn-ghost" data-bulk-file="1" title="${escapeHtml(files.length > 1 ? L.copyFileAllTitle : L.copyFileTitle)}">${escapeHtml(L.copyFile)}</button>`
      : '';

  const bulkActionsHtml =
    files.length > 1
      ? `
        <div class="header-actions">
          ${headerStatusHtml}
          ${copyFileHeaderBtn}
          <button type="button" class="btn btn-xs btn-ghost" data-bulk-copy="plain" title="${escapeHtml(L.copyAllTitle)}">${escapeHtml(L.copyAll)}</button>
          <button type="button" class="btn btn-xs btn-ghost" data-bulk-copy="index" title="${escapeHtml(L.copyIndexTitle)}">${escapeHtml(L.copyIndex)}</button>
        </div>
      `
      : `
        <div class="header-actions">
          ${headerStatusHtml}
          ${copyFileHeaderBtn}
          <span class="hint">${escapeHtml(L.hint)}</span>
        </div>
      `;

  root.innerHTML = `
    <div class="card">
      <div class="header">
        <div class="title-wrap">
          <span class="title">${escapeHtml(currentState.title)}</span>
          ${currentState.note ? `<span class="note">${escapeHtml(currentState.note)}</span>` : ''}
        </div>
        ${bulkActionsHtml}
      </div>
      <div class="list">${rowsHtml}</div>
    </div>
    ${renderContextMenu(files)}
  `;

  root.querySelectorAll('button[data-bulk-file]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeContextMenu(false);
      runBulkCopyFiles(files);
    });
  });

  root.querySelectorAll('button[data-bulk-copy]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeContextMenu(false);
      const mode = btn.getAttribute('data-bulk-copy') || 'plain';
      runBulkCopy(mode, files);
    });
  });

  root.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeContextMenu(false);
      const idx = Number(btn.getAttribute('data-idx'));
      selectedIdx = idx;
      const action = btn.getAttribute('data-action');
      const file = files[idx];
      if (file && action) {
        runAction(action, file);
      }
    });
  });

  root.querySelectorAll('button[data-ctx-action]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const action = btn.getAttribute('data-ctx-action');
      const idx = contextMenu ? contextMenu.idx : selectedIdx;
      closeContextMenu(false);
      const file = files[idx];
      if (file && action) {
        runAction(action, file);
      }
    });
  });

  root.querySelectorAll('.row[data-idx]').forEach((rowEl) => {
    rowEl.addEventListener('click', () => {
      closeContextMenu(false);
      const idx = Number(rowEl.getAttribute('data-idx'));
      if (selectedIdx !== idx) {
        selectedIdx = idx;
        render();
      } else {
        render();
      }
      root.querySelector(`.row[data-idx="${selectedIdx}"]`)?.focus({ preventScroll: true });
    });
    rowEl.addEventListener('dblclick', () => {
      closeContextMenu(false);
      const idx = Number(rowEl.getAttribute('data-idx'));
      selectedIdx = idx;
      const file = files[idx];
      if (file) {
        runAction('reveal_in_finder', file);
      }
    });
    rowEl.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const idx = Number(rowEl.getAttribute('data-idx'));
      selectedIdx = idx;
      contextMenu = { idx, x: event.clientX, y: event.clientY };
      render();
    });
    rowEl.addEventListener('dragstart', (event) => {
      const idx = Number(rowEl.getAttribute('data-idx'));
      const file = files[idx];
      if (!file || !file.exists || !event.dataTransfer) {
        event.preventDefault();
        return;
      }
      const uri = toFileUri(file.path);
      const mime = guessMime(file.ext);
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData('text/uri-list', uri);
      event.dataTransfer.setData('text/plain', file.path);
      try {
        event.dataTransfer.setData('DownloadURL', `${mime}:${file.name}:${uri}`);
      } catch {
        // ignore if unsupported
      }
    });
  });
}

document.addEventListener('click', (event) => {
  if (!contextMenu) return;
  if (event.target?.closest?.('.ctx-menu')) return;
  closeContextMenu(true);
});

document.addEventListener('keydown', (event) => {
  const files = Array.isArray(currentState.files) ? currentState.files : [];
  if (files.length === 0) return;
  const activeFile = files[selectedIdx] || files[0];
  if (!activeFile) return;

  if (event.key === 'Escape') {
    if (contextMenu) {
      event.preventDefault();
      closeContextMenu(true);
      return;
    }
    if (activeQlPath) {
      event.preventDefault();
      closeQuickLook();
    }
    return;
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    closeContextMenu(false);
    selectedIdx = (selectedIdx + 1) % files.length;
    render();
    const nextFile = files[selectedIdx];
    if (activeQlPath && nextFile?.exists && !nextFile.isDirectory) {
      runAction('quick_look', nextFile, { toggle: false });
    }
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    closeContextMenu(false);
    selectedIdx = (selectedIdx - 1 + files.length) % files.length;
    render();
    const prevFile = files[selectedIdx];
    if (activeQlPath && prevFile?.exists && !prevFile.isDirectory) {
      runAction('quick_look', prevFile, { toggle: false });
    }
  } else if (event.key === ' ' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    closeContextMenu(false);
    if (activeFile.exists && !activeFile.isDirectory) {
      runAction('quick_look', activeFile, { toggle: true });
    }
  } else if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    if (document.activeElement?.tagName === 'BUTTON') return;
    event.preventDefault();
    closeContextMenu(false);
    runAction('reveal_in_finder', activeFile);
  } else if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'c') {
    event.preventDefault();
    closeContextMenu(false);
    if (activeFile.exists) {
      runAction('copy_file', activeFile);
    }
  } else if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'c') {
    if (window.getSelection?.()?.toString()) return;
    event.preventDefault();
    closeContextMenu(false);
    runAction('copy_path', activeFile);
  }
});

function applyTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (typeof ctx.locale === 'string' && ctx.locale) {
    activeLang = ctx.locale.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  }
}

app.ontoolinput = ({ arguments: args }) => {
  const paths = Array.isArray(args?.paths) ? args.paths : [];
  const L = tr();
  contextMenu = null;
  currentState = {
    loading: true,
    title: args?.title || (paths.length > 1 ? L.defaultTitlePlural(paths.length) : L.defaultTitle),
    note: args?.note || '',
    files: [],
  };
  render();
};

app.ontoolresult = (result) => {
  const sc = result?.structuredContent;
  if (sc?.lang === 'zh' || sc?.lang === 'en') activeLang = sc.lang;
  const L = tr();
  selectedIdx = 0;
  contextMenu = null;
  if (sc && Array.isArray(sc.files)) {
    currentState = {
      loading: false,
      title: sc.title || L.defaultTitle,
      note: sc.note || '',
      files: sc.files,
    };
  } else {
    currentState = {
      loading: false,
      title: L.defaultTitle,
      note: '',
      files: [],
    };
  }
  render();
};

app.onhostcontextchanged = (ctx) => {
  applyTheme(ctx);
  render();
};

render();

await app.connect();
applyTheme(app.getHostContext());
