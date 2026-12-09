# antigravity-icon-kit

[English](README.md) | [中文文档](README.zh-CN.md)

![配色预览](assets/preview.svg)

为 macOS 上的 Google Antigravity 更换自定义图标，并在软件更新后自动保持图标。这个仓库同时包含标准 Antigravity 插件和独立命令行工具，不安装后台常驻进程。

## 解决的问题

在 macOS 上修改 Antigravity 图标或区分多个账号窗口时，常见四个问题：

1. **更新后图标失效**：软件升级会替换整个 `.app` 目录，手动粘贴的自定义图标会丢失。
2. **改动包内资源破坏签名**：直接替换 `Contents/Resources/icon.icns` 或 `Assets.car` 会导致 Google 官方代码签名失效。
3. **后台守护进程耗电**：为了监听更新而常驻 `LaunchAgent` 属于额外开销。
4. **白边与新版系统灰框**：从 `icon.icns` 抠白底容易留白边，纯 `.icns` 图标在 macOS Tahoe 上还会套一层灰色边框。

`antigravity-icon-kit` 的处理方式：

- 运行时直接从本机 `/Applications/Antigravity.app/Contents/Resources/Assets.car` 提取 1024×1024 透明前景图形，仓库内不包含任何第三方图标素材。
- 使用本机 `clang` 编译原生 Objective-C 辅助程序，通过 CoreGraphics 按指定 `#RRGGBB` 颜色渲染圆角矩形图标。
- 通过顶层 `Icon\r` 与 `FinderInfo` 应用图标，不修改签名包内部文件，`codesign --verify -v` 校验保持通过。
- 生成独立的 `.app` 启动器，只在点击打开软件时检查版本同步和图标状态，启动完成后立即退出，没有后台常驻进程。

## 环境要求

- macOS（支持 Apple Silicon 与 Intel）
- 已安装 Xcode Command Line Tools（用于 `clang` 编译，可执行 `xcode-select --install` 安装）
- 本机已安装 `/Applications/Antigravity.app`
- 多账号模式（`--profile`）需要本机已安装 [ParaGravity](https://github.com/edison-land/paragravity)（`~/.local/bin/pgrav`）

## 方式一：作为 Antigravity 插件安装

将仓库克隆到 Antigravity 全局插件目录：

```bash
git clone https://github.com/zhengze0528-cmd/antigravity-icon-kit.git \
  ~/.gemini/config/plugins/antigravity-icon-kit
```

在 Antigravity 的插件管理页启用 **Antigravity Icon Kit** 后，可以直接用自然语言操作：

- “把我的 Antigravity 图标换成午夜蓝，并且更新后不要失效”
- “给我的 work 账号创建一个墨绿色图标的独立启动器”
- “把现有启动器的图标颜色改成 `#4C3A9E`”

## 方式二：直接使用命令行工具

```bash
git clone https://github.com/zhengze0528-cmd/antigravity-icon-kit.git
cd antigravity-icon-kit
chmod +x bin/agy-icon
```

### 单账号防更新启动器

在 `/Applications` 创建 `Antigravity Midnight.app`。以后从这个入口打开软件，它会在启动前检查 `/Applications/Antigravity.app` 的图标状态，如果更新导致图标丢失就自动补回：

```bash
./bin/agy-icon create --color midnight --name "Antigravity Midnight"
```

### 多账号分身启动器（配合 ParaGravity）

在 `/Applications` 创建 `Antigravity work.app`，运行副本保存在 `~/Library/Application Support/Antigravity work/Runtimes.noindex/`。每次启动前，如果检测到主程序升级到新版本，会自动用 `ditto` 同步运行副本并补上自定义图标：

```bash
./bin/agy-icon create --profile work --color "#115E59"
```

### 更换已有启动器的颜色

```bash
./bin/agy-icon recolor "/Applications/Antigravity work.app" --color "#4C3A9E"
```

### 单次直接应用或还原图标

```bash
# 不创建启动器，直接修改指定 App 图标
./bin/agy-icon apply --color "#1C1F26" --target "/Applications/Antigravity.app"

# 还原为默认图标
./bin/agy-icon reset "/Applications/Antigravity.app"

# 查看内置配色列表
./bin/agy-icon presets
```

## 内置配色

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

也支持传入任意 6 位十六进制颜色，例如 `#2563EB`。

## 程序坞缓存说明

macOS 会缓存正在运行进程的程序坞（Dock）图标。改完图标后，退出（`⌘Q`）正在运行的 Antigravity 窗口，再通过新启动器重新打开，程序坞图标就会刷新。

## 目录结构

```text
antigravity-icon-kit/
├── plugin.json                  # Antigravity 插件清单
├── assets/logo.svg              # 插件列表图标
├── skills/antigravity-icon/
│   └── SKILL.md                 # 插件技能说明
├── bin/agy-icon                 # 主命令行与启动器生成脚本
├── src/agy-icon-helper.m        # 原生 Objective-C 源码（本地编译，无预编译二进制）
├── tests/test-smoke.sh          # 端到端自测脚本
├── README.md
├── README.zh-CN.md
└── LICENSE
```

## 许可协议

MIT 协议。本项目为独立社区工具，与 Google 无关联，仓库内不包含任何 Google 图标素材或预编译二进制文件。
