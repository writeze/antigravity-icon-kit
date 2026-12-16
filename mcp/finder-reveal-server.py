#!/usr/bin/env python3
"""Zero-dependency macOS Finder Reveal MCP App server (stdio JSON-RPC 2.0)."""

import json
import os
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import unquote, urlparse

APP_URI = "ui://finder-reveal/card.html"
DEFAULT_HTML_PATH = Path(__file__).resolve().parent / "card.html"
QUICK_LOOK_HUD_PATH = Path(__file__).resolve().parent / "quick-look-hud.js"
PLUGIN_MANIFEST_PATH = Path(__file__).resolve().parent.parent / "plugin.json"


def detect_lang():
    for key in ("LC_ALL", "LC_MESSAGES", "LANG"):
        val = (os.environ.get(key) or "").strip().lower()
        if not val or val in ("c", "posix") or val.startswith("c."):
            continue
        if val.startswith("zh"):
            return "zh"
        return "en"
    for key in ("AppleLocale", "AppleLanguages"):
        try:
            res = subprocess.run(
                ["/usr/bin/defaults", "read", "-g", key],
                capture_output=True,
                text=True,
                timeout=1.5,
            )
            if res.returncode == 0 and "zh" in res.stdout.strip().lower()[:40]:
                return "zh"
        except Exception:
            pass
    return "en"


LANG = detect_lang()
_ACTIVE_QL = {"proc": None, "path": None}


def copy_files_to_pasteboard(paths):
    """Write real macOS file URL objects to NSPasteboard so Cmd+V pastes actual files into WeChat/Finder/Mail."""
    jxa = """
ObjC.import("AppKit");
function run(argv) {
  if (!argv || argv.length === 0) return "empty";
  const pb = $.NSPasteboard.generalPasteboard;
  pb.clearContents;
  const arr = $.NSMutableArray.array;
  for (let i = 0; i < argv.length; i++) {
    arr.addObject($.NSURL.fileURLWithPath(String(argv[i])));
  }
  return pb.writeObjects(arr) ? "ok" : "fail";
}
"""
    res = subprocess.run(
        ["/usr/bin/osascript", "-l", "JavaScript", "-e", jxa, "--", *paths],
        capture_output=True,
        text=True,
        timeout=3.0,
    )
    return res.returncode == 0 and (res.stdout or "").strip() == "ok"


def activate_pid_frontmost(pid):
    jxa = f"""
ObjC.import("AppKit");
const app = $.NSRunningApplication.runningApplicationWithProcessIdentifier({int(pid)});
if (app && !app.isNil()) {{
  app.activateWithOptions($.NSApplicationActivateIgnoringOtherApps);
  "ok";
}} else {{
  "wait";
}}
"""
    for _ in range(8):
        try:
            res = subprocess.run(
                ["/usr/bin/osascript", "-l", "JavaScript", "-e", jxa],
                capture_output=True,
                text=True,
                timeout=1.5,
            )
            if (res.stdout or "").strip() == "ok":
                return True
        except Exception:
            break
        time.sleep(0.06)
    return False


def stop_active_quick_look():
    proc = _ACTIVE_QL.get("proc")
    was_running = False
    if proc is not None and proc.poll() is None:
        was_running = True
        try:
            proc.terminate()
            proc.wait(timeout=0.6)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass
    _ACTIVE_QL["proc"] = None
    _ACTIVE_QL["path"] = None
    return was_running


def t(zh_text, en_text):
    return zh_text if LANG == "zh" else en_text


def load_plugin_version():
    try:
        data = json.loads(PLUGIN_MANIFEST_PATH.read_text(encoding="utf-8"))
        ver = data.get("version")
        if isinstance(ver, str) and ver.strip():
            return ver.strip()
    except OSError:
        pass
    except json.JSONDecodeError:
        pass
    return "0.6.0"

BLOCKED_OPEN_EXTS = {
    ".app",
    ".command",
    ".sh",
    ".zsh",
    ".bash",
    ".csh",
    ".ksh",
    ".pkg",
    ".mpkg",
    ".scpt",
    ".applescript",
    ".workflow",
    ".action",
    ".terminal",
    ".tool",
    ".exe",
    ".bat",
    ".cmd",
}

VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".heic", ".bmp", ".tiff"}
AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}
ARCHIVE_EXTS = {".zip", ".tar", ".gz", ".tgz", ".7z", ".rar", ".bz2", ".xz"}
DOC_EXTS = {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".md", ".txt", ".csv"}
CODE_EXTS = {
    ".js", ".mjs", ".ts", ".tsx", ".jsx", ".py", ".go", ".rs", ".java",
    ".json", ".yaml", ".yml", ".html", ".css", ".m", ".swift", ".c", ".h",
}


def normalize_local_path(raw):
    if not isinstance(raw, str):
        return ""
    p = raw.strip()
    if not p:
        return ""
    if p.startswith("file://"):
        parsed = urlparse(p)
        p = unquote(parsed.path or "")
    p = os.path.expanduser(p)
    return os.path.abspath(p)


def classify_kind(ext, is_dir):
    if is_dir:
        return "folder"
    e = ext.lower()
    if e in VIDEO_EXTS:
        return "video"
    if e in IMAGE_EXTS:
        return "image"
    if e in AUDIO_EXTS:
        return "audio"
    if e in ARCHIVE_EXTS:
        return "archive"
    if e in DOC_EXTS:
        return "doc"
    if e in CODE_EXTS:
        return "code"
    return "file"


def format_size(num_bytes):
    if not isinstance(num_bytes, (int, float)) or num_bytes < 0:
        return ""
    if num_bytes < 1024:
        return f"{int(num_bytes)} B"
    units = ["KB", "MB", "GB", "TB"]
    val = float(num_bytes) / 1024.0
    idx = 0
    while val >= 1024.0 and idx < len(units) - 1:
        val /= 1024.0
        idx += 1
    if val >= 100:
        return f"{val:.0f} {units[idx]}"
    if val >= 10:
        return f"{val:.1f} {units[idx]}"
    return f"{val:.2f} {units[idx]}"


def shorten_dir(dir_path):
    home = os.path.expanduser("~")
    if dir_path == home:
        return "~"
    if dir_path.startswith(home + os.sep):
        return "~" + dir_path[len(home):]
    return dir_path


def inspect_path(raw_path):
    resolved = normalize_local_path(raw_path)
    if not resolved:
        return {
            "path": str(raw_path or ""),
            "name": str(raw_path or "(空路径)"),
            "dir": "",
            "shortDir": "",
            "ext": "",
            "kind": "file",
            "exists": False,
            "isDirectory": False,
            "size": 0,
            "sizeLabel": "",
            "openAllowed": False,
        }

    name = os.path.basename(resolved) or resolved
    parent = os.path.dirname(resolved)
    ext = os.path.splitext(resolved)[1].lower()

    try:
        st = os.stat(resolved)
        is_dir = os.path.isdir(resolved)
        open_allowed = is_dir or (ext not in BLOCKED_OPEN_EXTS)
        return {
            "path": resolved,
            "name": name,
            "dir": parent,
            "shortDir": shorten_dir(parent),
            "ext": "" if is_dir else ext.lstrip(".").upper(),
            "kind": classify_kind(ext, is_dir),
            "exists": True,
            "isDirectory": is_dir,
            "size": 0 if is_dir else st.st_size,
            "sizeLabel": t("文件夹", "Folder") if is_dir else format_size(st.st_size),
            "mtimeMs": st.st_mtime * 1000.0,
            "openAllowed": open_allowed,
        }
    except OSError:
        return {
            "path": resolved,
            "name": name,
            "dir": parent,
            "shortDir": shorten_dir(parent),
            "ext": ext.lstrip(".").upper(),
            "kind": classify_kind(ext, False),
            "exists": False,
            "isDirectory": False,
            "size": 0,
            "sizeLabel": t("未找到", "Missing"),
            "openAllowed": False,
        }


def handle_show_file_card(args):
    raw_paths = args.get("paths")
    if not isinstance(raw_paths, list):
        single = args.get("path")
        raw_paths = [single] if isinstance(single, str) else []

    deduped = []
    seen = set()
    for item in raw_paths:
        if not isinstance(item, str) or not item.strip():
            continue
        key = normalize_local_path(item) or item.strip()
        if key in seen:
            continue
        seen.add(key)
        deduped.append(item)

    files = [inspect_path(p) for p in deduped[:20]]
    raw_title = args.get("title")
    if isinstance(raw_title, str) and raw_title.strip():
        title = raw_title.strip()
    elif len(files) == 1:
        title = t("本地文件", "Local File")
    else:
        title = t(f"本地文件 ({len(files)})", f"Local Files ({len(files)})")
    note = args.get("note").strip() if isinstance(args.get("note"), str) else ""

    missing_lbl = t("不存在", "missing")
    summary_lines = [
        f"- {f['name']} ({f['sizeLabel']}) — {f['path']}"
        if f["exists"]
        else f"- {f['name']} ({missing_lbl}) — {f['path']}"
        for f in files
    ]
    return {
        "content": [
            {
                "type": "text",
                "text": t(
                    f"已展示访达直达卡片（{len(files)} 项）：\n",
                    f"Rendered Finder Reveal card ({len(files)} item(s)):\n",
                ) + "\n".join(summary_lines),
            }
        ],
        "structuredContent": {
            "title": title,
            "note": note,
            "lang": LANG,
            "files": files,
        },
    }


def handle_reveal_in_finder(args):
    target = normalize_local_path(args.get("path"))
    if not target:
        return {
            "isError": True,
            "content": [{"type": "text", "text": "路径为空"}],
            "structuredContent": {"ok": False, "error": "路径为空"},
        }

    if os.path.exists(target):
        cmd = ["/usr/bin/open", target] if os.path.isdir(target) else ["/usr/bin/open", "-R", target]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode == 0:
            return {
                "content": [{"type": "text", "text": t(f"已在访达中显示：{target}", f"Revealed in Finder: {target}")}],
                "structuredContent": {"ok": True, "action": "reveal", "path": target},
            }
        err = res.stderr.strip() or f"open exited with code {res.returncode}"
        return {
            "isError": True,
            "content": [{"type": "text", "text": t(f"打开访达失败：{err}", f"Failed to reveal in Finder: {err}")}],
            "structuredContent": {"ok": False, "error": err},
        }

    parent = os.path.dirname(target)
    if parent and os.path.isdir(parent):
        res = subprocess.run(["/usr/bin/open", parent], capture_output=True, text=True)
        if res.returncode == 0:
            msg = t("原文件已移动，已打开上级目录", "File moved — opened parent folder")
            return {
                "content": [{"type": "text", "text": t(f"原文件已移动，已打开所在目录：{parent}", f"File moved, opened parent folder: {parent}")}],
                "structuredContent": {
                    "ok": True,
                    "action": "reveal_parent",
                    "path": parent,
                    "message": msg,
                },
            }

    err_missing = t("文件及上级目录均不存在", "File and parent directory not found")
    return {
        "isError": True,
        "content": [{"type": "text", "text": err_missing}],
        "structuredContent": {"ok": False, "error": err_missing},
    }


def handle_open_file(args):
    target = normalize_local_path(args.get("path"))
    if not target:
        return {
            "isError": True,
            "content": [{"type": "text", "text": "路径为空"}],
            "structuredContent": {"ok": False, "error": "路径为空"},
        }

    if not os.path.exists(target):
        return {
            "isError": True,
            "content": [{"type": "text", "text": "文件不存在或无法打开"}],
            "structuredContent": {"ok": False, "error": "文件不存在或无法打开"},
        }

    ext = os.path.splitext(target)[1].lower()
    if not os.path.isdir(target) and ext in BLOCKED_OPEN_EXTS:
        msg = t(
            f"已拦截可执行类型 ({ext})，请改用「访达」按钮",
            f"Blocked executable type ({ext}) — use Finder instead",
        )
        return {
            "isError": True,
            "content": [{"type": "text", "text": msg}],
            "structuredContent": {"ok": False, "error": msg},
        }

    res = subprocess.run(["/usr/bin/open", target], capture_output=True, text=True)
    if res.returncode == 0:
        return {
            "content": [{"type": "text", "text": t(f"已用默认应用打开：{target}", f"Opened with default app: {target}")}],
            "structuredContent": {"ok": True, "action": "open", "path": target},
        }
    err = res.stderr.strip() or f"open exited with code {res.returncode}"
    return {
        "isError": True,
        "content": [{"type": "text", "text": f"无法打开文件：{err}"}],
        "structuredContent": {"ok": False, "error": err},
    }


def handle_copy_path(args):
    target = normalize_local_path(args.get("path"))
    if not target:
        return {
            "isError": True,
            "content": [{"type": "text", "text": "路径为空"}],
            "structuredContent": {"ok": False, "error": "路径为空"},
        }

    res = subprocess.run(["/usr/bin/pbcopy"], input=target.encode("utf-8"), capture_output=True)
    if res.returncode == 0:
        return {
            "content": [{"type": "text", "text": f"已复制路径：{target}"}],
            "structuredContent": {"ok": True, "action": "copy", "path": target},
        }
    return {
        "isError": True,
        "content": [{"type": "text", "text": "复制失败"}],
        "structuredContent": {"ok": False, "error": "复制失败"},
    }


def describe_index_entry(path):
    """Inspect stat metadata only (0 bytes read)."""
    folder_lbl = t("文件夹", "Folder")
    try:
        st = os.stat(path)
        if os.path.isdir(path):
            return f"{path} ({folder_lbl})"
        return f"{path} ({format_size(st.st_size)})"
    except OSError:
        return path


def handle_copy_all_paths(args):
    raw_paths = args.get("paths")
    if not isinstance(raw_paths, list):
        msg = t("路径列表为空", "Empty path list")
        return {
            "isError": True,
            "content": [{"type": "text", "text": msg}],
            "structuredContent": {"ok": False, "error": msg},
        }

    mode = args.get("mode") if args.get("mode") in ("plain", "index") else "plain"
    deduped = []
    seen = set()
    for item in raw_paths:
        norm = normalize_local_path(item)
        if norm and norm not in seen:
            seen.add(norm)
            deduped.append(norm)

    if not deduped:
        msg = t("没有有效路径", "No valid paths")
        return {
            "isError": True,
            "content": [{"type": "text", "text": msg}],
            "structuredContent": {"ok": False, "error": msg},
        }

    tag = t("[本地文件索引]", "[Local File Index]")
    if mode == "index":
        if len(deduped) == 1:
            text = f"{tag} {describe_index_entry(deduped[0])}"
        else:
            text = "\n".join([tag] + [f"- {describe_index_entry(p)}" for p in deduped])
    else:
        text = "\n".join(deduped)

    res = subprocess.run(["/usr/bin/pbcopy"], input=text.encode("utf-8"), capture_output=True)
    if res.returncode == 0:
        label = (
            t(f"已复制 {len(deduped)} 项路径索引", f"Copied {len(deduped)} path index items")
            if mode == "index"
            else t(f"已复制 {len(deduped)} 条路径", f"Copied {len(deduped)} paths")
        )
        return {
            "content": [{"type": "text", "text": label}],
            "structuredContent": {
                "ok": True,
                "action": "copy_all",
                "mode": mode,
                "count": len(deduped),
                "message": label,
            },
        }
    err_msg = t("批量复制失败", "Failed to copy paths")
    return {
        "isError": True,
        "content": [{"type": "text", "text": err_msg}],
        "structuredContent": {"ok": False, "error": err_msg},
    }


def handle_copy_file(args):
    raw_paths = args.get("paths")
    if not isinstance(raw_paths, list):
        single = args.get("path")
        raw_paths = [single] if isinstance(single, str) else []

    existing = []
    seen = set()
    for item in raw_paths:
        norm = normalize_local_path(item)
        if norm and norm not in seen and os.path.exists(norm):
            seen.add(norm)
            existing.append(norm)

    if not existing:
        msg = t("文件不存在，无法复制", "File not found")
        return {
            "isError": True,
            "content": [{"type": "text", "text": msg}],
            "structuredContent": {"ok": False, "error": msg},
        }

    try:
        ok = copy_files_to_pasteboard(existing)
    except Exception as exc:
        err = str(exc)
        return {
            "isError": True,
            "content": [{"type": "text", "text": t(f"复制文件失败：{err}", f"Failed to copy file: {err}")}],
            "structuredContent": {"ok": False, "error": err},
        }

    if ok:
        if len(existing) == 1:
            msg = t("已复制文件（可直接 ⌘V 粘贴）", "File copied (⌘V to share)")
        else:
            msg = t(f"已复制 {len(existing)} 个文件（可直接 ⌘V 粘贴）", f"Copied {len(existing)} files (⌘V to share)")
        return {
            "content": [{"type": "text", "text": msg}],
            "structuredContent": {
                "ok": True,
                "action": "copy_file",
                "count": len(existing),
                "paths": existing,
                "message": msg,
            },
        }

    err_msg = t("复制文件到剪贴板失败", "Failed to copy file to clipboard")
    return {
        "isError": True,
        "content": [{"type": "text", "text": err_msg}],
        "structuredContent": {"ok": False, "error": err_msg},
    }


def handle_quick_look(args):
    target = normalize_local_path(args.get("path"))
    toggle = bool(args.get("toggle", True))
    if not target:
        msg = t("路径为空", "Empty path")
        return {
            "isError": True,
            "content": [{"type": "text", "text": msg}],
            "structuredContent": {"ok": False, "error": msg},
        }

    # Finder-style Spacebar toggle: pressing Space / Quick Look again on the active preview closes it.
    cur_proc = _ACTIVE_QL.get("proc")
    cur_path = _ACTIVE_QL.get("path")
    if toggle and cur_proc is not None and cur_proc.poll() is None and cur_path == target:
        stop_active_quick_look()
        closed_msg = t("已关闭快速查看", "Closed Quick Look")
        return {
            "content": [{"type": "text", "text": closed_msg}],
            "structuredContent": {"ok": True, "action": "quick_look_closed", "open": False, "path": target, "message": closed_msg},
        }

    if not os.path.exists(target):
        msg = t("文件不存在，无法预览", "File not found")
        return {
            "isError": True,
            "content": [{"type": "text", "text": msg}],
            "structuredContent": {"ok": False, "error": msg},
        }

    if os.path.isdir(target):
        msg = t("文件夹请直接使用「访达」打开", "Use Finder to open folders")
        return {
            "isError": True,
            "content": [{"type": "text", "text": msg}],
            "structuredContent": {"ok": False, "error": msg},
        }

    stop_active_quick_look()
    try:
        use_hud = QUICK_LOOK_HUD_PATH.is_file()
        cmd = (
            ["/usr/bin/osascript", "-l", "JavaScript", str(QUICK_LOOK_HUD_PATH), target, LANG]
            if use_hud
            else ["/usr/bin/qlmanage", "-p", target]
        )
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        _ACTIVE_QL["proc"] = proc
        _ACTIVE_QL["path"] = target
        if not use_hud:
            activate_pid_frontmost(proc.pid)
        ok_msg = t("已打开快速查看", "Quick Look open")
        return {
            "content": [{"type": "text", "text": t(f"已启动快速查看：{target}", f"Opened Quick Look: {target}")}],
            "structuredContent": {"ok": True, "action": "quick_look", "open": True, "path": target, "message": ok_msg},
        }
    except OSError as exc:
        err = str(exc)
        return {
            "isError": True,
            "content": [{"type": "text", "text": t(f"启动快速查看失败：{err}", f"Quick Look failed: {err}")}],
            "structuredContent": {"ok": False, "error": err},
        }


def handle_close_quick_look(_args):
    was_open = stop_active_quick_look()
    msg = t("已关闭快速查看", "Closed Quick Look") if was_open else t("当前无预览窗口", "No active Quick Look")
    return {
        "content": [{"type": "text", "text": msg}],
        "structuredContent": {"ok": True, "action": "quick_look_closed", "open": False, "message": msg},
    }


TOOLS = [
    {
        "name": "show_file_card",
        "title": "显示访达直达文件卡片",
        "description": (
            "Render an inline interactive file card for one or more local files or folders, "
            "letting the user double-click or click buttons to reveal in macOS Finder, "
            "preview via Quick Look, open with the default app, or copy single/all paths."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "paths": {
                    "type": "array",
                    "items": {"type": "string"},
                    "minItems": 1,
                    "maxItems": 20,
                    "description": "One or more local absolute file or directory paths (file:// URIs and ~ are also accepted).",
                },
                "title": {
                    "type": "string",
                    "description": 'Optional short header title for the card (e.g. "导出视频" or "生成文件").',
                },
                "note": {
                    "type": "string",
                    "description": "Optional one-line note displayed under the title.",
                },
            },
            "required": ["paths"],
        },
        "_meta": {
            "ui": {
                "resourceUri": APP_URI,
            }
        },
    },
    {
        "name": "reveal_in_finder",
        "title": "Reveal in Finder",
        "description": "Reveal a local file or folder in macOS Finder (app-only).",
        "inputSchema": {
            "type": "object",
            "properties": {"path": {"type": "string"}},
            "required": ["path"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "open_file",
        "title": "Open File",
        "description": "Open a local file or folder with the default macOS application (app-only).",
        "inputSchema": {
            "type": "object",
            "properties": {"path": {"type": "string"}},
            "required": ["path"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "copy_path",
        "title": "Copy Path",
        "description": "Copy a local file path to the macOS clipboard using pbcopy (app-only).",
        "inputSchema": {
            "type": "object",
            "properties": {"path": {"type": "string"}},
            "required": ["path"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "copy_all_paths",
        "title": "Copy All Paths",
        "description": "Copy multiple local paths or a zero-upload path index list to the macOS clipboard (app-only).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "paths": {"type": "array", "items": {"type": "string"}, "minItems": 1},
                "mode": {"type": "string", "enum": ["plain", "index"]},
            },
            "required": ["paths"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "copy_file",
        "title": "Copy File Object",
        "description": "Copy one or more local files as native macOS file URL objects to NSPasteboard for Cmd+V pasting into Finder, WeChat, Slack, or Mail (app-only).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "path": {"type": "string"},
                "paths": {"type": "array", "items": {"type": "string"}, "minItems": 1},
            },
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "quick_look",
        "title": "Quick Look Preview",
        "description": "Toggle a frontmost macOS Quick Look preview for a local file (app-only).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "path": {"type": "string"},
                "toggle": {"type": "boolean"},
            },
            "required": ["path"],
        },
        "_meta": {"ui": {"visibility": ["app"]}},
    },
    {
        "name": "close_quick_look",
        "title": "Close Quick Look",
        "description": "Close the currently open macOS Quick Look preview window (app-only).",
        "inputSchema": {"type": "object", "properties": {}},
        "_meta": {"ui": {"visibility": ["app"]}},
    },
]


def send_message(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def handle_request(msg):
    req_id = msg.get("id")
    method = msg.get("method", "")
    params = msg.get("params") or {}

    # Notifications have no id and expect no reply.
    if req_id is None:
        return

    try:
        if method == "initialize":
            client_version = params.get("protocolVersion") or "2024-11-05"
            result = {
                "protocolVersion": client_version,
                "capabilities": {
                    "tools": {},
                    "resources": {},
                },
                "serverInfo": {
                    "name": "finder-reveal",
                    "version": load_plugin_version(),
                },
            }
            send_message({"jsonrpc": "2.0", "id": req_id, "result": result})
            return

        if method == "ping":
            send_message({"jsonrpc": "2.0", "id": req_id, "result": {}})
            return

        if method == "resources/list":
            send_message({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "resources": [
                        {
                            "uri": APP_URI,
                            "name": "Finder Reveal File Card",
                            "description": "Interactive local file card with macOS Finder reveal, open, and copy-path buttons.",
                            "mimeType": "text/html;profile=mcp-app",
                            "_meta": {"ui": {"prefersBorder": False}},
                        }
                    ]
                },
            })
            return

        if method == "resources/templates/list":
            send_message({"jsonrpc": "2.0", "id": req_id, "result": {"resourceTemplates": []}})
            return

        if method == "resources/read":
            uri = params.get("uri")
            if uri != APP_URI:
                send_message({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "error": {"code": -32602, "message": f"Unknown resource URI: {uri}"},
                })
                return
            html_path = Path(os.environ.get("FINDER_REVEAL_APP_HTML") or DEFAULT_HTML_PATH)
            html = html_path.read_text(encoding="utf-8")
            send_message({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "contents": [
                        {
                            "uri": APP_URI,
                            "mimeType": "text/html;profile=mcp-app",
                            "text": html,
                            "_meta": {"ui": {"prefersBorder": False}},
                        }
                    ]
                },
            })
            return

        if method == "tools/list":
            send_message({"jsonrpc": "2.0", "id": req_id, "result": {"tools": TOOLS}})
            return

        if method == "tools/call":
            tool_name = params.get("name")
            tool_args = params.get("arguments") or {}
            if tool_name == "show_file_card":
                res = handle_show_file_card(tool_args)
            elif tool_name == "reveal_in_finder":
                res = handle_reveal_in_finder(tool_args)
            elif tool_name == "open_file":
                res = handle_open_file(tool_args)
            elif tool_name == "copy_path":
                res = handle_copy_path(tool_args)
            elif tool_name == "copy_all_paths":
                res = handle_copy_all_paths(tool_args)
            elif tool_name == "copy_file":
                res = handle_copy_file(tool_args)
            elif tool_name == "quick_look":
                res = handle_quick_look(tool_args)
            elif tool_name == "close_quick_look":
                res = handle_close_quick_look(tool_args)
            else:
                send_message({
                    "jsonrpc": "2.0",
                    "id": req_id,
                    "error": {"code": -32601, "message": f"Unknown tool: {tool_name}"},
                })
                return
            send_message({"jsonrpc": "2.0", "id": req_id, "result": res})
            return

        send_message({
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32601, "message": f"Method not found: {method}"},
        })
    except Exception as exc:
        send_message({
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32603, "message": str(exc)},
        })


def main():
    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError as exc:
            send_message({
                "jsonrpc": "2.0",
                "id": None,
                "error": {"code": -32700, "message": f"Parse error: {exc}"},
            })
            continue
        if isinstance(msg, dict):
            handle_request(msg)


if __name__ == "__main__":
    main()
