import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const root = document.getElementById('root');
const app = new App({ name: 'Finder Reveal', version: '1.0.0' }, {});

let currentState = {
  loading: true,
  title: '本地文件',
  note: '',
  files: [],
};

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
  const paths = files.map((f) => f.path).filter(Boolean);
  if (paths.length === 0) return;
  setHeaderStatus(mode === 'index' ? '正在复制索引...' : '正在复制全部路径...', 'info', 0);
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
        '复制失败';
      setHeaderStatus(msg, 'error', 3600);
      return;
    }
    setHeaderStatus(
      payload.message || (mode === 'index' ? '已复制路径索引' : '已复制全部路径'),
      'ok',
    );
  } catch (err) {
    if (mode === 'plain' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(paths.join('\n'));
        setHeaderStatus(`已复制 ${paths.length} 条路径`, 'ok');
        return;
      } catch {
        // ignore fallback failure
      }
    }
    const msg = err instanceof Error ? err.message : '调用失败';
    setHeaderStatus(msg, 'error', 3600);
  }
}

async function runAction(action, file) {
  const filePath = file.path;
  if (!filePath) return;

  const busyLabel =
    action === 'reveal_in_finder'
      ? '正在打开访达...'
      : action === 'quick_look'
        ? '正在打开预览...'
        : action === 'open_file'
          ? '正在打开...'
          : '正在复制...';
  setRowStatus(filePath, busyLabel, 'info', 0);

  try {
    const res = await app.callServerTool({
      name: action,
      arguments: { path: filePath },
    });

    const payload = res?.structuredContent || {};
    if (res?.isError || payload.ok === false) {
      const msg =
        payload.error ||
        res?.content?.find((c) => c.type === 'text')?.text ||
        '操作失败';
      setRowStatus(filePath, msg, 'error', 4000);
      return;
    }

    if (action === 'reveal_in_finder') {
      setRowStatus(filePath, payload.message || '已在访达中定位', 'ok');
    } else if (action === 'quick_look') {
      setRowStatus(filePath, payload.message || '已打开快速查看', 'ok');
    } else if (action === 'open_file') {
      setRowStatus(filePath, '已用默认应用打开', 'ok');
    } else if (action === 'copy_path') {
      setRowStatus(filePath, '已复制路径', 'ok');
    }
  } catch (err) {
    // Clipboard fallback if needed
    if (action === 'copy_path' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(filePath);
        setRowStatus(filePath, '已复制路径', 'ok');
        return;
      } catch {
        // ignore fallback failure
      }
    }
    const msg = err instanceof Error ? err.message : '调用失败';
    setRowStatus(filePath, msg, 'error', 4000);
  }
}

function render() {
  if (!root) return;

  if (currentState.loading) {
    root.innerHTML = `
      <div class="card">
        <div class="header">
          <div class="title-wrap">
            <span class="title">${escapeHtml(currentState.title)}</span>
          </div>
          <span class="hint">正在读取文件信息...</span>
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
          <span class="hint">没有可显示的文件</span>
        </div>
      </div>
    `;
    return;
  }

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

      const previewBtnHtml =
        file.exists && !file.isDirectory
          ? `<button type="button" class="btn btn-secondary" data-action="quick_look" data-idx="${idx}" title="使用 macOS 快速查看预览">预览</button>`
          : '';

      const openBtnHtml =
        file.exists && file.openAllowed && !file.isDirectory
          ? `<button type="button" class="btn btn-secondary" data-action="open_file" data-idx="${idx}" title="用系统默认应用打开">打开</button>`
          : '';

      return `
        <div class="row ${file.exists ? '' : 'row-missing'}" data-idx="${idx}" title="双击直接在访达中显示">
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
            <button type="button" class="btn btn-primary" data-action="reveal_in_finder" data-idx="${idx}" title="在 macOS 访达中显示并选中">
              <svg class="ico" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3.05a1.5 1.5 0 0 1 1.15.54l.85 1.02c.19.23.47.36.77.36h3.18A1.5 1.5 0 0 1 14 6.42v5.08A1.5 1.5 0 0 1 12.5 13h-9A1.5 1.5 0 0 1 2 11.5v-7Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>
              </svg>
              <span>访达</span>
            </button>
            ${previewBtnHtml}
            ${openBtnHtml}
            <button type="button" class="btn btn-ghost" data-action="copy_path" data-idx="${idx}" title="复制完整路径">复制路径</button>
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
          <button type="button" class="btn btn-xs btn-ghost" data-bulk-copy="plain" title="复制卡片中全部绝对路径">复制全部</button>
          <button type="button" class="btn btn-xs btn-ghost" data-bulk-copy="index" title="以 [本地文件索引] 格式复制全部路径（0 B 上传）">复制索引</button>
        </div>
      `
      : `<div class="header-actions">${headerStatusHtml}<span class="hint">双击条目直达访达</span></div>`;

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
      const action = btn.getAttribute('data-action');
      const file = files[idx];
      if (file && action) {
        runAction(action, file);
      }
    });
  });

  root.querySelectorAll('.row[data-idx]').forEach((rowEl) => {
    rowEl.addEventListener('dblclick', () => {
      const idx = Number(rowEl.getAttribute('data-idx'));
      const file = files[idx];
      if (file) {
        runAction('reveal_in_finder', file);
      }
    });
  });
}

function applyTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

app.ontoolinput = ({ arguments: args }) => {
  const paths = Array.isArray(args?.paths) ? args.paths : [];
  currentState = {
    loading: true,
    title: args?.title || (paths.length > 1 ? `本地文件 (${paths.length})` : '本地文件'),
    note: args?.note || '',
    files: [],
  };
  render();
};

app.ontoolresult = (result) => {
  const sc = result?.structuredContent;
  if (sc && Array.isArray(sc.files)) {
    currentState = {
      loading: false,
      title: sc.title || '本地文件',
      note: sc.note || '',
      files: sc.files,
    };
  } else {
    currentState = {
      loading: false,
      title: '本地文件',
      note: '',
      files: [],
    };
  }
  render();
};

app.onhostcontextchanged = (ctx) => {
  applyTheme(ctx);
};

render();

await app.connect();
applyTheme(app.getHostContext());
