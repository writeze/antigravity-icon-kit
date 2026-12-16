<div align="center">
  <img src="assets/logo.svg" width="92" height="92" alt="antigravity-icon-kit logo" />
  <h1>antigravity-icon-kit</h1>
  <p><b>一个 Antigravity，多个独立账号，程序坞一眼分清。</b><br/>面向 macOS 的防更新自定义图标、独立多账号启动器、账号级访达免上传路由、本地实时图标工坊与对话内嵌访达卡片——零后台常驻进程。</p>
  <p>
    <a href="README.md">English</a> · <b>中文文档</b> · <a href="AGENT_SETUP.md">AI Agent 自动配置指引</a>
  </p>
  <p>
    <a href="README.zh-CN.md#环境要求"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-111111?style=flat-square&logo=apple&logoColor=white" alt="仅支持 macOS" /></a>
    <a href="https://github.com/writeze/antigravity-icon-kit/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/writeze/antigravity-icon-kit/ci.yml?label=macOS%20CI&style=flat-square" alt="macOS CI" /></a>
    <a href="https://github.com/writeze/antigravity-icon-kit/releases"><img src="https://img.shields.io/github/v/release/writeze/antigravity-icon-kit?style=flat-square" alt="Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0071e3?style=flat-square" alt="License: MIT" /></a>
  </p>
  <img src="assets/hero.jpg" alt="Antigravity Icon Kit macOS 图标主视觉" width="760" />
</div>

> **仅适用于 macOS 系统**（Apple Silicon 与 Intel 均支持）。基于 macOS `.app` 包结构、LaunchServices、访达、Quick Look、启动台与程序坞实现，不支持 Windows 或 Linux。

| 能力维度 | 手动改图标 / 后台监听脚本 | `antigravity-icon-kit` |
| --- | --- | --- |
| Antigravity 版本更新 | 每次升级都被还原 | **点击启动时自动同步恢复** |
| 官方代码签名校验 | 改包内资源导致签名失效 | **保持 `codesign --verify` 通过** |
| 后台常驻与耗电 | 需要 LaunchAgent 持续轮询 | **零后台进程、零常驻监听** |
| 多账号隔离多开 | 容易串成同一个 Google 账号 | **独立分身 + `MGYProfile` 联动** |
| 对话交付本地文件 | `file://` 无法直达访达 | **内置零依赖 `/usr/bin/python3` MCP 卡片** |
| 20MB+ 大文件引用 | 拖入输入框触发上传或超限 | **访达快速操作直插索引（0 B 上传）** |

## 一句话交给你的 AI Agent 自动配置

不需要手动敲命令。把下面这句话直接发给你的 **Antigravity、Claude Code、Cursor 或 Codex**：

```text
读取 https://raw.githubusercontent.com/writeze/antigravity-icon-kit/main/AGENT_SETUP.md ，在我的 Mac 上配置第二个独立 Antigravity 账号启动器（午夜蓝图标，自动同步版本，并刷新 macOS 图标缓存确保启动台和程序坞一致）。
```

如果你只需要给单个主账号换防更新图标：

```text
读取 https://raw.githubusercontent.com/writeze/antigravity-icon-kit/main/AGENT_SETUP.md ，在我的 Mac 上给 Antigravity.app 创建一个午夜蓝的防更新启动器并刷新图标缓存。
```

## 解决的问题

在 macOS 上修改 Antigravity 图标或像 MultiClaude 一样多开账号时，常见五个问题：

1. **更新后图标失效**：软件升级会替换整个 `.app` 目录，手动粘贴的自定义图标会丢失。
2. **改动包内资源破坏签名**：直接替换 `Contents/Resources/icon.icns` 或 `Assets.car` 会导致 Google 官方代码签名失效。
3. **后台守护进程耗电**：为了监听更新而常驻 `LaunchAgent` 属于额外开销。
4. **白边与新版系统灰框**：从 `icon.icns` 抠白底容易留白边，纯 `.icns` 图标在 macOS Tahoe 上还会套一层灰色边框。
5. **程序坞与启动台/访达图标不统一**：换色后如果不递增 `CFBundleVersion` 并刷新 macOS `IconServices` 缓存，容易出现程序坞已变色、但启动台或应用程序列表仍显示旧颜色的情况。

`antigravity-icon-kit` 的处理方式：

- 运行时直接从本机 `Antigravity.app` 的 `Assets.car` 提取 1024×1024 透明前景图形（未来若图层改名会自动回退到 `icon.icns` 去白底提取），图标均基于本机已安装应用动态生成。
- 使用本机 `clang` 编译原生 Objective-C 辅助程序，支持纯色 `#RRGGBB`、双色渐变 `#RRGGBB,#RRGGBB` 和可选的右下角文字角标（`--badge WORK`）。
- 通过顶层 `Icon\r` 与 `FinderInfo` 应用图标，不修改签名包内部文件，`codesign --verify -v` 校验保持通过。
- 生成独立的 `.app` 启动器，只在点击打开软件时检查版本同步和图标状态，启动完成后立即退出，没有后台常驻进程。同步到新版本后弹一条系统通知；出错提示按系统语言显示中文或英文。
- 内置 `agy-icon flush-cache` 和换色自动递增版本号，保证访达、启动台、聚焦搜索和程序坞显示完全一致。
- 内置零外部依赖的 **访达直达卡片** MCP App（基于 macOS 自带 `/usr/bin/python3`），交付视频、图片、文件夹等本地文件时在对话中直接渲染交互卡片，支持**双击条目直达访达**、**空格键悬浮 Quick Look 预览**（自动定位到屏幕空余位置，不遮挡底部输入框，不打开右侧面板，且内置原生拖拽分享与系统分享菜单）、**右键快捷菜单**、**复制文件对象**（`⇧⌘C`，可直接 `⌘V` 发微信/访达/邮件）、复制单条/全部路径与 `[本地文件索引]`，执行一次 `install-plugin` 即可自动同步到主账号和全部 ParaGravity 分身。
- 内置 **大文件免上传访达快速操作**（`agy-icon install-quick-action`），可将 20MB+ 文件或文件夹路径索引直接粘贴到 Antigravity 提示框（0 B 读取与上传）；并提供 `agy-icon update` 一键从 GitHub 拉取并同步升级主账号和全部分身插件。

## 环境要求

- **仅支持 macOS**（Apple Silicon 与 Intel）
- 已安装 Xcode Command Line Tools（用于 `clang` 编译，可执行 `xcode-select --install` 安装）
- 本机 `/Applications` 或 `~/Applications` 中已安装 `Antigravity.app`
- 多账号模式（`setup-profile` / `--profile`）需要本机已安装 [ParaGravity](https://github.com/edison-land/paragravity)（`~/.local/bin/pgrav`）

## 快速安装

### Homebrew（推荐）

```bash
brew install writeze/tap/agy-icon
agy-icon install-plugin        # 安装 Antigravity 插件与访达直达卡片
agy-icon install-quick-action  # 可选：安装大文件免上传访达快速操作
```

### 一行命令安装（CLI + Antigravity 插件 + 访达快速操作）

```bash
curl -fsSL https://raw.githubusercontent.com/writeze/antigravity-icon-kit/main/install.sh | bash -s -- --all
```

如不需要访达快速操作可改用 `--plugin`，去掉参数则只安装命令行工具（`~/.local/bin/agy-icon`）。带上 `--plugin` 或 `--all` 安装后，在 Antigravity 的插件管理页启用 **Antigravity Icon Kit (macOS)** 即可在对话中直接调用。后续运行 `agy-icon update`（或 `brew upgrade agy-icon && agy-icon install-plugin`）即可升级并同步全部分身插件。

装一次，所有账号都能用：安装脚本总是装到你的真实用户目录，即使是在分身窗口里让 Agent 执行（这时 `$HOME` 指向分身目录）。装完后会把 `agy-icon` 软链接到每个 ParaGravity 分身的 `~/.local/bin`，并把插件复制进每个分身。之后用 `setup-profile` 新建的分身会自动带上命令行、插件和 Skills。

### 手动克隆

```bash
git clone https://github.com/writeze/antigravity-icon-kit.git
cd antigravity-icon-kit
./bin/agy-icon doctor
./bin/agy-icon install-plugin   # 可选：安装为 Antigravity 插件
```

## 命令行用法

### 多账号一键配置（类似 MultiClaude）

一条命令自动完成：创建 ParaGravity 隔离配置（如尚未创建）、复制带官方签名的运行副本、在 `/Applications` 生成带自定义颜色和角标的启动器、并刷新 macOS 图标缓存：

```bash
agy-icon setup-profile work --color aurora --badge WORK
```

新分身会自动链接主账号的 Skills、`agy-icon` 命令和插件。不需要时加 `--no-link`。

### 接管以前做的启动器（`adopt`）

手动做的或 0.4 之前生成的启动器没有 `launcher.conf`，`list` 和 `sync` 以前会跳过它们。现在 `agy-icon list` 和 `agy-icon doctor` 会把它们列出来，用 `adopt` 原地接管：

```bash
agy-icon adopt "/Applications/Antigravity work.app" --dry-run   # 只显示识别结果，不做改动
agy-icon adopt "/Applications/Antigravity work.app"             # 保留现有图标
agy-icon adopt "/Applications/Antigravity work.app" --color dusk --badge WORK
```

- 分身名从旧启动脚本里的 `pgrav launch <名字>` 读取；读不到时用 `--profile` 指定。
- 路径不变，程序坞里固定的图标照常可用。旧包移到 `~/Library/Application Support/antigravity-icon-kit/Backups.noindex/`，不会删除。
- 不传 `--color` 时保留现有图标，颜色记为 `custom`；之后用 `recolor` 改色需要带 `--color`。

### 用手机远程唤醒分身（Multigravity `mgy`）

分身启动器会在 `Info.plist` 里用 `MGYProfile` 键写明自己对应的分身（例如 `MGYProfile = work`）。用 `--profile work` 启动的 Multigravity 网关靠这个键找到该启动器，远程唤醒时打开它，而不是主程序 `Antigravity.app`（直接打开主程序不会使用分身的隔离 HOME）。更早版本生成的启动器，下次运行 `agy-icon sync` 时会补上这个键。

每个分身在 `/Applications` 或 `~/Applications` 里只保留一个启动器。mgy 如果找到同一分身的两个启动器，不会自行选择，需要删掉多余的那个，或在该分身的 `.env` 里设置 `MGY_DESKTOP_APP_PATH`。

### 实例同步、Skill 同步与共享文件

- **实例同步**：每次打开分身启动器（或运行 `agy-icon sync`），都会检查 `/Applications/Antigravity.app` 是否升级了新版本，自动用 `ditto` 原子同步运行副本并补回自定义图标。
- **Skill 同步与共享文件**：将主账号的 Skills（`~/.agents`、`~/.gemini/config/skills`）和常用目录/配置（`Desktop`、`Documents`、`Downloads`、`.gitconfig`、`.ssh`、`.zshrc`）安全软链接到分身目录，不覆盖已有文件，也绝不碰 `~/.gemini/antigravity`（保证 Google 账号登录态严格隔离）：

```bash
agy-icon link-shared work --all          # 同时同步 Skills 与共享文件
agy-icon link-shared work --skills       # 仅同步 Skills
agy-icon link-shared work --files        # 仅同步共享文件与 Git/SSH 配置
```

### 单账号防更新启动器

在 `/Applications` 创建 `Antigravity Midnight.app`。以后从这个入口打开软件，它会在启动前检查 `/Applications/Antigravity.app` 的图标状态，如果更新导致图标丢失就自动补回：

```bash
agy-icon create --color midnight --name "Antigravity Midnight"
agy-icon flush-cache
```

### 更换已有启动器的颜色或角标

```bash
agy-icon recolor "/Applications/Antigravity work.app" --color "#1E3A8A,#6D28D9" --badge PRO
agy-icon recolor "/Applications/Antigravity work.app" --clear-badge
agy-icon flush-cache
```

### 图标工坊、校验、列表、批量同步、刷新缓存、升级与自检

```bash
agy-icon studio                # 打开本地实时图标工坊（浅/深色程序坞 32/64/128 px 预览）
agy-icon verify --json         # 机器可验证自检（签名、Icon\r、版本一致性、MGYProfile）
agy-icon list
agy-icon sync
agy-icon flush-cache
agy-icon apply --color "#1C1F26" --target "/Applications/Antigravity.app"
agy-icon reset "/Applications/Antigravity.app"
agy-icon update --check
agy-icon update
agy-icon doctor
agy-icon presets
```

## 对话内嵌「访达直达」文件卡片（MCP App）

Antigravity 聊天区里普通的 `file://` 链接无法直接双击跳转 macOS 访达定位文件。使用 `--plugin` 或 `agy-icon install-plugin` 安装后，本插件会同时把内置的 `finder-reveal` MCP App 与自动触发规则（`rules/AGENTS.md`）同步到主账号和所有 ParaGravity 分身：

- 当 Agent 生成或交付本地文件（如 `.mp4`、`.png`、`.pdf`、`.zip` 或项目目录）时，会在对话里自动附带一张紧凑的文件操作卡片。
- **双击条目**（或按 `Enter`）/ 点击 **访达** 按钮：直接调用 `open -R` 弹出 macOS 访达并高亮选中该文件。
- 按 `Space`（或点击 **预览**）直接唤起 macOS Quick Look（`qlmanage -p`）预览，按 `⌘C` 复制路径，`↑`/`↓` 切换行，点击 **打开** 用系统默认应用打开（自动拦截 `.sh` / `.command` / `.app` 等可执行类型）。
- 自动按系统语言切换中文/英文界面；多文件卡片顶部提供一键 **复制全部** 与 **复制索引**（`[本地文件索引]` 零上传格式）按钮。
- 整个 MCP 服务使用系统自带的 `/usr/bin/python3` 运行，不需要安装 Node.js 或任何第三方运行时依赖；所有系统操作工具均设为 `visibility: ["app"]`，只能由用户点击卡片触发。
- 如需二次开发并重新打包卡片界面，修改 `mcp-ui/src/main.js` 后运行 `npm --prefix mcp-ui install && npm --prefix mcp-ui run build` 即可更新 `mcp/card.html`。

## 账号级大文件免上传：访达「快速操作」直达指定账号

直接把 20MB+ 的视频、压缩包或文件夹拖入 Antigravity 输入框会触发文件上传或超限。安装内置的零后台常驻 macOS 访达快速操作后，可全局或按账号定向将路径索引粘贴进指定 Antigravity 窗口：

```bash
agy-icon install-quick-action                  # 发送到当前最前端的 Antigravity 窗口
agy-icon install-quick-action --profile work   # 精准路由到 work 分身窗口
agy-icon install-quick-action --profile main   # 精准路由到主账号窗口
```

- **访达右键定向发送**：选中任意大小的文件或文件夹 → 右键 **快速操作** → **发送路径索引到 Antigravity** 或 **发送路径索引到 Antigravity (work)**（英文系统下自动显示英文菜单名）。
- **0 B 读取与上传**：只读取路径和体积，格式化为 `[本地文件索引] /path/to/demo.mp4 (24.8 MB)`，按独立运行目录精准定位对应账号进程并粘贴（若分身未启动则复制并拉起对应启动器）。
- 也可在终端运行 `agy-icon send-path [--profile work] <文件...>`，或用 `agy-icon uninstall-quick-action [--profile work]` 卸载。

## 内置配色

![配色与角标预览](assets/preview.svg)

### 纯色

| 名称 | 色值 | 说明 |
| --- | --- | --- |
| `graphite` | `#1C1F26` | 石墨黑 |
| `midnight` | `#1D3557` | 午夜蓝 |
| `indigo` | `#4C3A9E` | 深靛紫 |
| `forest` | `#115E59` | 森林青 |
| `slate` | `#334155` | 石板灰蓝 |
| `plum` | `#581C87` | 梅子深紫 |
| `teal` | `#0F766E` | 深蓝绿 |
| `crimson` | `#7F1D1D` | 深绯红 |

### 双色渐变

| 名称 | 色值 | 说明 |
| --- | --- | --- |
| `aurora` | `#0F766E,#312E81` | 极光青紫 |
| `ocean` | `#1D4ED8,#0F766E` | 深海蓝绿 |
| `dusk` | `#4C1D95,#9D174D` | 暮光紫红 |
| `carbon` | `#334155,#0F172A` | 碳灰渐变 |

也支持传入任意 `#RRGGBB` 纯色或 `#RRGGBB,#RRGGBB` 双色渐变。

## 为什么反重力多开容易变成“同一个账号”

在 macOS 上直接复制一份 `Antigravity.app` 或用 `open -n -a Antigravity` 多开，**两个窗口最终会变成同一个 Google 账号**（甚至互相覆盖登录态和会话），主要原因有三个：

1. **共用 `$HOME` 与 `~/.gemini/antigravity`**：Antigravity 的 `language_server` 会把账号状态和对话记录保存在 `$HOME/.gemini/antigravity` 下。如果不为每个分身单独重定向 `HOME`（由 [ParaGravity](https://github.com/edison-land/paragravity) 完成），两个窗口读写的其实是同一份登录状态。
2. **共用相同的 `CFBundleIdentifier`（`com.google.antigravity`）**：直接从聚焦搜索或 `open -a` 打开复制出来的 `.app`，macOS 往往会直接把请求转给已经在跑的主账号 Electron 进程。多账号务必始终通过本工具生成的独立启动器（`/Applications/Antigravity <profile>.app`）打开。
3. **浏览器 Google OAuth 默认自动登录了主号**：在第二个窗口里点击登录跳到浏览器时，浏览器如果默认已登录第一个 Google 账号，点太快就会把分身也绑成主号。请务必在 Google 登录页手动选择或切换为**第二个账号**。

使用 `agy-icon setup-profile` 会自动通过 ParaGravity 隔离 `HOME` 与 `--user-data-dir` 并搭配独立运行副本，从根本上避免第 1、2 两类串号问题。

## 启动台与程序坞缓存说明

如果换色后访达或启动台（Apps）里还显示旧颜色，运行 `agy-icon flush-cache` 即可刷新用户级 `IconServices`、访达和程序坞缓存（不会清空你固定在程序坞里的图标）。正在运行中的窗口退出（`⌘Q`）后重新点开启动器即可刷新。

## 许可协议

MIT 协议。本项目为独立社区工具，与 Google 无关联，仓库内不包含任何 Google 图标素材或预编译二进制文件。
