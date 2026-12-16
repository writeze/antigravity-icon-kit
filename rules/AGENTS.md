# macOS Finder Reveal & Zero-Upload Local File Path Index

## 1. Inline Finder Reveal File Cards (`show_file_card`)

When you create, export, record, download, or deliver local files that the user is likely to inspect or share in macOS Finder (such as `.mp4`, `.mov`, `.gif`, `.png`, `.jpg`, `.webp`, `.pdf`, `.zip`, `.dmg`, audio files, or generated project folders), call the `show_file_card` tool from the `antigravity-icon-kit` `finder-reveal` MCP server with those paths so the user gets an inline card in chat with **double-click to reveal in Finder**, **访达**, **预览** (Quick Look), **打开**, **复制路径**, and batch copy actions.

Guidelines:
- Pass absolute local paths in `paths` (multiple files can be grouped into a single card).
- Still include regular clickable `file://` links in your text reply as usual; the card complements them with direct Finder actions.
- Only call `show_file_card` for final deliverables or files the user asked to view/locate — do not spam cards for intermediate scratch files or routine code edits.
- If the user asks to open or locate a local file in Finder, call `show_file_card` for that path.

## 2. Zero-Upload Local File Path Index (`[本地文件索引]` / `[Local File Index]`)

Users can send large local files (20MB+ videos, archives, folders) into the chat prompt box **without uploading file contents** via the macOS Finder Quick Action (global or account-routed with `agy-icon install-quick-action [--profile <name>]`) or `⌥⌘C` + `⌘V`:

- When a user message contains `[本地文件索引] /abs/path/to/file (size)` or `[Local File Index] /abs/path/to/file (size)` (single-line or bulleted list), treat those paths as local file references that were intentionally not uploaded.
- Operate directly on the local paths with available tools/commands rather than asking the user to upload the file.
