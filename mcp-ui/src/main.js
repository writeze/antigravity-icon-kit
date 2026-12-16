import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const root = document.getElementById('root');
const app = new App({ name: 'Finder Reveal', version: '0.7.0' }, {});

const I18N = {
  zh: {
    defaultTitle: '本地文件',
    defaultTitlePlural: (n) => `本地文件 (${n})`,
    loading: '正在读取文件信息...',
    empty: '没有可显示的文件',
    hint: '双击直达访达 · 空格预览 · ⌘C 复制',
    rowTitle: '单击选中（空格预览 / 回车访达 / ⌘C 复制），双击直接定位访达',
    finder: '访达',
    finderTitle: '在 macOS 访达中显示并选中',
    preview: '预览',
    previewTitle: '使用 macOS 快速查看预览 (Space)',
    open: '打开',
    openTitle: '用系统默认应用打开',
    copyPath: '复制路径',
    copyPathTitle: '复制完整路径 (⌘C)',
    copyAll: '复制全部',
    copyAllTitle: '复制卡片中全部绝对路径',
    copyIndex: '复制索引',
    copyIndexTitle: '以 [本地文件索引] 格式复制全部路径（0 B 上传）',
    busyReveal: '正在打开访达...',
    busyPreview: '正在打开预览...',
    busyOpen: '正在打开...',
    busyCopy: '正在复制...',
    busyBulkAll: '正在复制全部路径...',
    busyBulkIndex: '正在复制索引...',
    okReveal: '已在访达中定位',
    okPreview: '已打开快速查看',
    okOpen: '已用默认应用打开',
    okCopy: '已复制路径',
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
    hint: 'Double-click Finder · Space preview · ⌘C copy',
    rowTitle: 'Click to select (Space: Quick Look, Enter: Finder, ⌘C: Copy) · Double-click to reveal',
    finder: 'Finder',
    finderTitle: 'Reveal in macOS Finder (Enter)',
    preview: 'Quick Look',
    previewTitle: 'Preview with macOS Quick Look (Space)',
    open: 'Open',
    openTitle: 'Open with default macOS app',
    copyPath: 'Copy Path',
    copyPathTitle: 'Copy absolute path (⌘C)',
    copyAll: 'Copy All',
    copyAllTitle: 'Copy all absolute paths',
    copyIndex: 'Copy Index',
    copyIndexTitle: 'Copy as zero-upload [Local File Index] list',
    busyReveal: 'Opening Finder...',
    busyPreview: 'Opening Quick Look...',
    busyOpen: 'Opening...',
    busyCopy: 'Copying...',
    busyBulkAll: 'Copying all paths...',
    busyBulkIndex: 'Copying path index...',
    okReveal: 'Revealed in Finder',
    okPreview: 'Opened Quick Look',
    okOpen: 'Opened with default app',
    okCopy: 'Path copied',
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
          : L.busyCopy;
  setRowStatus(filePath, busyLabel, 'info', 0);

  try {
    const res = await app.callServerTool({
      name: action,
      arguments: { path: filePath, ...extraArgs },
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

      const thumbHtml = file.thumbDataUrl
        ? `<img class="thumb" src="${escapeHtml(file.thumbDataUrl)}" alt="" draggable="false" />`
        : `<div class="badge badge-${escapeHtml(file.kind || 'file')}">${escapeHtml(badge)}</div>`;

      const selCls = idx === selectedIdx && files.length > 0 ? 'row-selected' : '';

      return `
        <div class="row ${file.exists ? '' : 'row-missing'} ${selCls}" data-idx="${idx}" tabindex="0" title="${escapeHtml(L.rowTitle)}">
          <div class="row-left">
            ${thumbHtml}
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

  const bulkActionsHtml =
    files.length > 1
      ? `
        <div class="header-actions">
          ${headerStatusHtml}
          <button type="button" class="btn btn-xs btn-ghost" data-bulk-copy="plain" title="${escapeHtml(L.copyAllTitle)}">${escapeHtml(L.copyAll)}</button>
          <button type="button" class="btn btn-xs btn-ghost" data-bulk-copy="index" title="${escapeHtml(L.copyIndexTitle)}">${escapeHtml(L.copyIndex)}</button>
        </div>
      `
      : `<div class="header-actions">${headerStatusHtml}<span class="hint">${escapeHtml(L.hint)}</span></div>`;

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
  `;

  root.querySelectorAll('button[data-bulk-copy]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const mode = btn.getAttribute('data-bulk-copy') || 'plain';
      runBulkCopy(mode, files);
    });
  });

  root.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const idx = Number(btn.getAttribute('data-idx'));
      selectedIdx = idx;
      const action = btn.getAttribute('data-action');
      const file = files[idx];
      if (file && action) {
        runAction(action, file);
      }
    });
  });

  root.querySelectorAll('.row[data-idx]').forEach((rowEl) => {
    rowEl.addEventListener('click', () => {
      const idx = Number(rowEl.getAttribute('data-idx'));
      if (selectedIdx !== idx) {
        selectedIdx = idx;
        render();
      }
      root.querySelector(`.row[data-idx="${selectedIdx}"]`)?.focus({ preventScroll: true });
    });
    rowEl.addEventListener('dblclick', () => {
      const idx = Number(rowEl.getAttribute('data-idx'));
      selectedIdx = idx;
      const file = files[idx];
      if (file) {
        runAction('reveal_in_finder', file);
      }
    });
  });
}

document.addEventListener('keydown', (event) => {
  const files = Array.isArray(currentState.files) ? currentState.files : [];
  if (files.length === 0) return;
  const activeFile = files[selectedIdx] || files[0];
  if (!activeFile) return;

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    selectedIdx = (selectedIdx + 1) % files.length;
    render();
    const nextFile = files[selectedIdx];
    if (activeQlPath && nextFile?.exists && !nextFile.isDirectory) {
      runAction('quick_look', nextFile, { toggle: false });
    }
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    selectedIdx = (selectedIdx - 1 + files.length) % files.length;
    render();
    const prevFile = files[selectedIdx];
    if (activeQlPath && prevFile?.exists && !prevFile.isDirectory) {
      runAction('quick_look', prevFile, { toggle: false });
    }
  } else if (event.key === 'Escape') {
    if (activeQlPath) {
      event.preventDefault();
      closeQuickLook();
    }
  } else if (event.key === ' ' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    if (activeFile.exists && !activeFile.isDirectory) {
      runAction('quick_look', activeFile, { toggle: true });
    }
  } else if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    if (document.activeElement?.tagName === 'BUTTON') return;
    event.preventDefault();
    runAction('reveal_in_finder', activeFile);
  } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c') {
    if (window.getSelection?.()?.toString()) return;
    event.preventDefault();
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
