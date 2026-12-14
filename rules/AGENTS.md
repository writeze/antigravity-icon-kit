# macOS Finder Reveal File Cards

When you create, export, record, download, or deliver local files that the user is likely to inspect or share in macOS Finder (such as `.mp4`, `.mov`, `.gif`, `.png`, `.jpg`, `.webp`, `.pdf`, `.zip`, `.dmg`, audio files, or generated project folders), call the `show_file_card` tool from the `antigravity-icon-kit` `finder-reveal` MCP server with those paths so the user gets an inline card in chat with **double-click to reveal in Finder**, **访达**, **打开**, and **复制路径** actions.

Guidelines:
- Pass absolute local paths in `paths` (multiple files can be grouped into a single card).
- Still include regular clickable `file://` links in your text reply as usual; the card complements them with direct Finder actions.
- Only call `show_file_card` for final deliverables or files the user asked to view/locate — do not spam cards for intermediate scratch files or routine code edits.
- If the user asks to open or locate a local file in Finder, call `show_file_card` for that path.
