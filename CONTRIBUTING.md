# Contributing

Contributions are welcome. Keep changes focused on solving custom, update-proof macOS icons for Antigravity cleanly and without background daemons.

## Guidelines

- **No copyrighted assets**: Do not commit Google Antigravity icons, screenshots containing proprietary assets, or precompiled binaries.
- **Zero external dependencies**: Scripts must run using standard macOS system tools (`bash`, `clang`, `sips`, `python3`, `ditto`, `codesign`, `xattr`).
- **Compiler warnings as errors**: `src/agy-icon-helper.m` must compile cleanly with `clang -O2 -Wall -Wextra -Werror`.
- **No background daemons**: Do not introduce LaunchAgents, cron jobs, or persistent background watchers.

## Running tests locally

```bash
./tests/test-smoke.sh
```

To test the CI path (using a synthetic transparent glyph instead of `/Applications/Antigravity.app`):

```bash
FORCE_SYNTHETIC_GLYPH=1 ./tests/test-smoke.sh
```
