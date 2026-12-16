import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const root = document.getElementById('root');
const app = new App({ name: 'Finder Reveal', version: '0.7.3' }, {});

const I18N = {
  zh: {
    defaultTitle: '本地文件',
    defaultTitlePlural: (n) => `本地文件 (${n})`,
    loading: '正在读取文件信息...',
    empty: '没有可显示的文件',
    hint: '单击选中 · 双击预览 · 右键更多',
    leftTitleFile: '单击选中（空格预览 / ⇧⌘C 复制文件 / ⌘C 复制路径），双击打开预览，右键更多操作',
    leftTitleDir: '单击选中，双击在访达中打开，右键更多操作',
    finder: '访达',
    finderTitle: '在 macOS 访达中显示并选中 (Enter)',
    preview: '预览',
    previewTitle: '在屏幕空余位置打开悬浮预览，含拖拽分享 (Space)',
    open: '打开',
    openTitle: '用系统默认应用打开',
    copyPath: '复制路径',
    copyPathTitle: '复制完整路径 (⌘C)',
    copyFile: '复制文件',
    copyFileTitle: '复制为系统文件对象，可直接 ⌘V 发微信 / 访达 (⇧⌘C)',
    copyFileAllTitle: '复制全部文件对象，可直接 ⌘V 批量粘贴分享',
    moreTitle: '更多操作（复制路径 / 索引 / 打开）',
    copyAll: '复制路径',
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
    okPreview: '预览已打开',
    okClosedPreview: '已关闭预览',
    okOpen: '已用默认应用打开',
    okCopy: '已复制路径',
    okCopyFile: '已复制文件（⌘V 粘贴）',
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
    hint: 'Click select · Double-click preview · Right-click more',
    leftTitleFile: 'Click to select (Space: preview, ⇧⌘C: copy file, ⌘C: copy path) · Double-click to preview · Right-click for menu',
    leftTitleDir: 'Click to select · Double-click to open in Finder · Right-click for menu',
    finder: 'Finder',
    finderTitle: 'Reveal in macOS Finder (Enter)',
    preview: 'Preview',
    previewTitle: 'Open floating preview in free screen space with drag-to-share (Space)',
    open: 'Open',
    openTitle: 'Open with default macOS app',
    copyPath: 'Copy Path',
    copyPathTitle: 'Copy absolute path (⌘C)',
    copyFile: 'Copy File',
    copyFileTitle: 'Copy as macOS file object to paste via ⌘V (⇧⌘C)',
    copyFileAllTitle: 'Copy all files as macOS file objects (⌘V to share)',
    moreTitle: 'More actions (Copy Path / Index / Open)',
    copyAll: 'Copy Paths',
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
    busyPreview: 'Opening preview...',
    busyOpen: 'Opening...',
    busyCopy: 'Copying...',
    busyCopyFile: 'Copying file...',
    busyBulkAll: 'Copying all paths...',
    busyBulkIndex: 'Copying path index...',
    okReveal: 'Revealed in Finder',
    okPreview: 'Preview open',
    okClosedPreview: 'Preview closed',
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

function getFiles() {
  return Array.isArray(currentState.files) ? currentState.files : [];
}

function updateSelectionInPlace(focusRow = false) {
  const rows = root?.querySelectorAll('.row[data-idx]') || [];
  rows.forEach((rowEl) => {
    const idx = Number(rowEl.getAttribute('data-idx'));
    rowEl.classList.toggle('row-selected', idx === selectedIdx);
  });
  if (focusRow) {
    root?.querySelector(`.row[data-idx="${selectedIdx}"] .row-left`)?.focus({ preventScroll: true });
  }
}

function updatePreviewButtonsInPlace() {
  const files = getFiles();
  root?.querySelectorAll('button[data-action="quick_look"]').forEach((btn) => {
    const idx = Number(btn.getAttribute('data-idx'));
    const file = files[idx];
    const isOpen = Boolean(activeQlPath && file && activeQlPath === file.path);
    btn.classList.toggle('btn-active', isOpen);
    btn.classList.toggle('btn-primary', !isOpen);
  });
}

function updateRowStatusInPlace(filePath) {
  const files = getFiles();
  const idx = files.findIndex((f) => f.path === filePath);
  if (idx < 0) return;
  const slot = root?.querySelector(`.row[data-idx="${idx}"] .status-slot`);
  if (!slot) return;
  const status = rowStatus.get(filePath);
  if (!status) {
    slot.innerHTML = '';
    return;
  }
  slot.innerHTML = `<span class="status status-${escapeHtml(status.tone)}">${escapeHtml(status.text)}</span>`;
}

function updateHeaderStatusInPlace() {
  const slot = root?.querySelector('.header-status-slot');
  if (!slot) return;
  if (!headerStatus) {
    slot.innerHTML = '';
    return;
  }
  slot.innerHTML = `<span class="status status-${escapeHtml(headerStatus.tone)}">${escapeHtml(headerStatus.text)}</span>`;
}

function renderContextMenuLayer() {
  const layer = root?.querySelector('#ctx-layer');
  if (!layer) return;
  if (!contextMenu) {
    layer.innerHTML = '';
    return;
  }
  const files = getFiles();
  const file = files[contextMenu.idx];
  if (!file) {
    contextMenu = null;
    layer.innerHTML = '';
    return;
  }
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

  const menuW = 220;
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

  layer.innerHTML = `
    <div class="ctx-menu" style="left:${left}px;top:${top}px;" role="menu">
      ${itemsHtml}
    </div>
  `;

  layer.querySelectorAll('button[data-ctx-action]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const action = btn.getAttribute('data-ctx-action');
      const idx = contextMenu ? contextMenu.idx : selectedIdx;
      closeContextMenu();
      const target = getFiles()[idx];
      if (target && action) {
        runAction(action, target);
      }
    });
  });
}

function closeContextMenu() {
  if (!contextMenu) return;
  contextMenu = null;
  renderContextMenuLayer();
}

function setRowStatus(filePath, text, tone = 'ok', autoClearMs = 2400) {
  if (statusTimers.has(filePath)) {
    clearTimeout(statusTimers.get(filePath));
    statusTimers.delete(filePath);
  }
  rowStatus.set(filePath, { text, tone });
  updateRowStatusInPlace(filePath);
  if (autoClearMs > 0) {
    const timer = setTimeout(() => {
      rowStatus.delete(filePath);
      statusTimers.delete(filePath);
      updateRowStatusInPlace(filePath);
    }, autoClearMs);
    statusTimers.set(filePath, timer);
  }
}

function setHeaderStatus(text, tone = 'ok', autoClearMs = 2400) {
  if (headerStatusTimer) {
    clearTimeout(headerStatusTimer);
    headerStatusTimer = null;
  }
  headerStatus = { text, tone };
  updateHeaderStatusInPlace();
  if (autoClearMs > 0) {
    headerStatusTimer = setTimeout(() => {
      headerStatus = null;
      headerStatusTimer = null;
      updateHeaderStatusInPlace();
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
  updatePreviewButtonsInPlace();
  try {
    await app.callServerTool({ name: 'close_quick_look', arguments: {} });
    setRowStatus(prevPath, tr().okClosedPreview, 'info', 1600);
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
      setRowStatus(filePath, msg, 'error', 3800);
      return;
    }

    if (action === 'reveal_in_finder') {
      setRowStatus(filePath, payload.message || L.okReveal, 'ok');
    } else if (action === 'quick_look') {
      activeQlPath = payload.open ? filePath : null;
      updatePreviewButtonsInPlace();
      setRowStatus(filePath, payload.message || (payload.open ? L.okPreview : L.okClosedPreview), payload.open ? 'ok' : 'info', 1800);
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
    setRowStatus(filePath, msg, 'error', 3800);
  }
}

function renderCard() {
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
      <div id="ctx-layer"></div>
    `;
    return;
  }

  const files = getFiles();
  if (files.length === 0) {
    root.innerHTML = `
      <div class="card">
        <div class="header">
          <span class="title">${escapeHtml(currentState.title)}</span>
          <span class="hint">${escapeHtml(L.empty)}</span>
        </div>
      </div>
      <div id="ctx-layer"></div>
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

      const isFile = file.exists && !file.isDirectory;
      const isQlOpen = activeQlPath && activeQlPath === file.path;
      const selCls = idx === selectedIdx ? 'row-selected' : '';
      const leftTitle = isFile ? L.leftTitleFile : L.leftTitleDir;

      const actionsHtml = isFile
        ? `
          <button type="button" class="btn ${isQlOpen ? 'btn-active' : 'btn-primary'}" data-action="quick_look" data-idx="${idx}" title="${escapeHtml(L.previewTitle)}">${escapeHtml(L.preview)}</button>
          <button type="button" class="btn btn-secondary" data-action="reveal_in_finder" data-idx="${idx}" title="${escapeHtml(L.finderTitle)}">${escapeHtml(L.finder)}</button>
          <button type="button" class="btn btn-ghost" data-action="copy_file" data-idx="${idx}" title="${escapeHtml(L.copyFileTitle)}">${escapeHtml(L.copyFile)}</button>
          <button type="button" class="btn btn-icon btn-ghost" data-more="${idx}" title="${escapeHtml(L.moreTitle)}" aria-label="${escapeHtml(L.moreTitle)}">⋯</button>
        `
        : `
          <button type="button" class="btn btn-primary" data-action="reveal_in_finder" data-idx="${idx}" title="${escapeHtml(L.finderTitle)}">${escapeHtml(L.finder)}</button>
          <button type="button" class="btn btn-ghost" data-action="copy_path" data-idx="${idx}" title="${escapeHtml(L.copyPathTitle)}">${escapeHtml(L.copyPath)}</button>
          <button type="button" class="btn btn-icon btn-ghost" data-more="${idx}" title="${escapeHtml(L.moreTitle)}" aria-label="${escapeHtml(L.moreTitle)}">⋯</button>
        `;

      return `
        <div class="row ${file.exists ? '' : 'row-missing'} ${selCls}" data-idx="${idx}">
          <div class="row-left" data-idx="${idx}" tabindex="0" title="${escapeHtml(leftTitle)}">
            <div class="badge badge-${escapeHtml(file.kind || 'file')}">${escapeHtml(badge)}</div>
            <div class="info">
              <div class="name-line">
                <span class="filename" title="${escapeHtml(file.path)}">${escapeHtml(file.name)}</span>
                <span class="status-slot">${statusHtml}</span>
              </div>
              <div class="meta" title="${escapeHtml(file.path)}">${escapeHtml(metaText)}</div>
            </div>
          </div>
          <div class="actions">${actionsHtml}</div>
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
          <span class="header-status-slot">${headerStatusHtml}</span>
          ${copyFileHeaderBtn}
          <button type="button" class="btn btn-xs btn-ghost" data-bulk-copy="plain" title="${escapeHtml(L.copyAllTitle)}">${escapeHtml(L.copyAll)}</button>
          <button type="button" class="btn btn-xs btn-ghost" data-bulk-copy="index" title="${escapeHtml(L.copyIndexTitle)}">${escapeHtml(L.copyIndex)}</button>
        </div>
      `
      : `
        <div class="header-actions">
          <span class="header-status-slot">${headerStatusHtml}</span>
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
    <div id="ctx-layer"></div>
  `;

  // Header actions
  root.querySelectorAll('button[data-bulk-file]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeContextMenu();
      runBulkCopyFiles(getFiles());
    });
  });

  root.querySelectorAll('button[data-bulk-copy]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeContextMenu();
      const mode = btn.getAttribute('data-bulk-copy') || 'plain';
      runBulkCopy(mode, getFiles());
    });
  });

  // Isolate .actions container so clicks/double-clicks on buttons NEVER leak to row selection or row double-click
  root.querySelectorAll('.actions').forEach((actEl) => {
    actEl.addEventListener('click', (event) => event.stopPropagation());
    actEl.addEventListener('dblclick', (event) => event.stopPropagation());
  });

  root.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeContextMenu();
      const idx = Number(btn.getAttribute('data-idx'));
      selectedIdx = idx;
      updateSelectionInPlace(false);
      const action = btn.getAttribute('data-action');
      const file = getFiles()[idx];
      if (file && action) {
        runAction(action, file);
      }
    });
  });

  root.querySelectorAll('button[data-more]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const idx = Number(btn.getAttribute('data-more'));
      selectedIdx = idx;
      updateSelectionInPlace(false);
      if (contextMenu && contextMenu.idx === idx) {
        closeContextMenu();
        return;
      }
      const rect = btn.getBoundingClientRect();
      contextMenu = { idx, x: rect.right - 220, y: rect.bottom + 4 };
      renderContextMenuLayer();
    });
  });

  // Left info area: single-click selects ONLY (no popup, no DOM rebuild); double-click previews file (or opens folder in Finder).
  root.querySelectorAll('.row-left[data-idx]').forEach((leftEl) => {
    leftEl.addEventListener('click', (event) => {
      event.stopPropagation();
      closeContextMenu();
      const idx = Number(leftEl.getAttribute('data-idx'));
      selectedIdx = idx;
      updateSelectionInPlace(true);
    });
    leftEl.addEventListener('dblclick', (event) => {
      event.stopPropagation();
      closeContextMenu();
      const idx = Number(leftEl.getAttribute('data-idx'));
      selectedIdx = idx;
      updateSelectionInPlace(false);
      const file = getFiles()[idx];
      if (!file) return;
      if (file.exists && !file.isDirectory) {
        runAction('quick_look', file, { toggle: false });
      } else {
        runAction('reveal_in_finder', file);
      }
    });
  });

  // Right-click anywhere on row opens context menu without rebuilding the card
  root.querySelectorAll('.row[data-idx]').forEach((rowEl) => {
    rowEl.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const idx = Number(rowEl.getAttribute('data-idx'));
      selectedIdx = idx;
      updateSelectionInPlace(false);
      contextMenu = { idx, x: event.clientX, y: event.clientY };
      renderContextMenuLayer();
    });
  });

  renderContextMenuLayer();
}

document.addEventListener('click', (event) => {
  if (!contextMenu) return;
  if (event.target?.closest?.('.ctx-menu') || event.target?.closest?.('button[data-more]')) return;
  closeContextMenu();
});

document.addEventListener('keydown', (event) => {
  const files = getFiles();
  if (files.length === 0) return;
  const activeFile = files[selectedIdx] || files[0];
  if (!activeFile) return;

  if (event.key === 'Escape') {
    if (contextMenu) {
      event.preventDefault();
      closeContextMenu();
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
    closeContextMenu();
    selectedIdx = (selectedIdx + 1) % files.length;
    updateSelectionInPlace(true);
    const nextFile = files[selectedIdx];
    if (activeQlPath && nextFile?.exists && !nextFile.isDirectory) {
      runAction('quick_look', nextFile, { toggle: false });
    }
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    closeContextMenu();
    selectedIdx = (selectedIdx - 1 + files.length) % files.length;
    updateSelectionInPlace(true);
    const prevFile = files[selectedIdx];
    if (activeQlPath && prevFile?.exists && !prevFile.isDirectory) {
      runAction('quick_look', prevFile, { toggle: false });
    }
  } else if (event.key === ' ' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    if (document.activeElement?.tagName === 'BUTTON') return;
    event.preventDefault();
    closeContextMenu();
    if (activeFile.exists && !activeFile.isDirectory) {
      runAction('quick_look', activeFile, { toggle: true });
    }
  } else if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    if (document.activeElement?.tagName === 'BUTTON') return;
    event.preventDefault();
    closeContextMenu();
    runAction('reveal_in_finder', activeFile);
  } else if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === 'c') {
    event.preventDefault();
    closeContextMenu();
    if (activeFile.exists) {
      runAction('copy_file', activeFile);
    }
  } else if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'c') {
    if (window.getSelection?.()?.toString()) return;
    event.preventDefault();
    closeContextMenu();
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
  renderCard();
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
  renderCard();
};

app.onhostcontextchanged = (ctx) => {
  applyTheme(ctx);
  renderCard();
};

renderCard();

await app.connect();
applyTheme(app.getHostContext());
