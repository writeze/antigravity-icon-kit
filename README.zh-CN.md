# antigravity-icon-kit

[![macOS CI](https://github.com/zhengze0528-cmd/antigravity-icon-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/zhengze0528-cmd/antigravity-icon-kit/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/zhengze0528-cmd/antigravity-icon-kit)](https://github.com/zhengze0528-cmd/antigravity-icon-kit/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[English](README.md) | [中文文档](README.zh-CN.md)

![配色与角标预览](assets/preview.svg)

为 macOS 上的 Google Antigravity 更换自定义图标，并在软件更新后自动保持图标。这个仓库同时包含标准 Antigravity 插件和独立命令行工具，不安装后台常驻进程。

## 解决的问题

在 macOS 上修改 Antigravity 图标或区分多个账号窗口时，常见四个问题：

1. **更新后图标失效**：软件升级会替换整个 `.app` 目录，手动粘贴的自定义图标会丢失。
2. **改动包内资源破坏签名**：直接替换 `Contents/Resources/icon.icns` 或 `Assets.car` 会导致 Google 官方代码签名失效。
3. **后台守护进程耗电**：为了监听更新而常驻 `LaunchAgent` 属于额外开销。
4. **白边与新版系统灰框**：从 `icon.icns` 抠白底容易留白边，纯 `.icns` 图标在 macOS Tahoe 上还会套一层灰色边框。

`antigravity-icon-kit` 的处理方式：

- 运行时直接从本机 `Antigravity.app` 的 `Assets.car` 提取 1024×1024 透明前景图形（未来若图层改名会自动回退到 `icon.icns` 去白底提取），仓库内不包含任何第三方图标素材。
- 使用本机 `clang` 编译原生 Objective-C 辅助程序，支持纯色 `#RRGGBB`、双色渐变 `#RRGGBB,#RRGGBB` 和可选的右下角文字角标（`--badge WORK`）。
- 通过顶层 `Icon\r` 与 `FinderInfo` 应用图标，不修改签名包内部文件，`codesign --verify -v` 校验保持通过。
- 生成独立的 `.app` 启动器，只在点击打开软件时检查版本同步和图标状态，启动完成后立即退出，没有后台常驻进程。

## 环境要求

- macOS（支持 Apple Silicon 与 Intel）
- 已安装 Xcode Command Line Tools（用于 `clang` 编译，可执行 `xcode-select --install` 安装）
- 本机 `/Applications` 或 `~/Applications` 中已安装 `Antigravity.app`
- 多账号模式（`--profile`）需要本机已安装 [ParaGravity](https://github.com/edison-land/paragravity)（`~/.local/bin/pgrav`）

## 快速安装

### 一行命令安装（CLI + Antigravity 插件）

```bash
curl -fsSL https://raw.githubusercontent.com/zhengze0528-cmd/antigravity-icon-kit/main/install.sh | bash -s -- --plugin
```

去掉 `--plugin` 则只安装命令行工具（`~/.local/bin/agy-icon`）。带上 `--plugin` 安装后，在 Antigravity 的插件管理页启用 **Antigravity Icon Kit**，即可在对话中直接操作：

- “把我的 Antigravity 图标换成午夜蓝，并且更新后不要失效”
- “给我的 work 账号创建一个极光渐变色、带 WORK 角标的独立启动器”
- “列出我所有的 Antigravity 启动器，把更新后失效的图标同步一下”

### 手动克隆

```bash
git clone https://github.com/zhengze0528-cmd/antigravity-icon-kit.git
cd antigravity-icon-kit
./bin/agy-icon doctor
./bin/agy-icon install-plugin   # 可选：安装为 Antigravity 插件
```

## 命令行用法

### 单账号防更新启动器

在 `/Applications` 创建 `Antigravity Midnight.app`。以后从这个入口打开软件，它会在启动前检查 `/Applications/Antigravity.app` 的图标状态，如果更新导致图标丢失就自动补回：

```bash
agy-icon create --color midnight --name "Antigravity Midnight"
```

### 多账号分身启动器（双色渐变 + 角标，配合 ParaGravity）

在 `/Applications` 创建 `Antigravity work.app`，运行副本保存在 `~/Library/Application Support/Antigravity work/Runtimes.noindex/`。每次启动前，如果检测到主程序升级到新版本，会自动同步运行副本并补上自定义图标：

```bash
agy-icon create --profile work --color aurora --badge WORK
```

### 更换已有启动器的颜色或角标

```bash
agy-icon recolor "/Applications/Antigravity work.app" --color "#1E3A8A,#6D28D9" --badge PRO
agy-icon recolor "/Applications/Antigravity work.app" --clear-badge
```

### 查看与批量同步所有启动器（不打开软件窗口）

```bash
agy-icon list
agy-icon sync
```

### 单次直接应用、还原与环境自检

```bash
agy-icon apply --color "#1C1F26" --target "/Applications/Antigravity.app"
agy-icon reset "/Applications/Antigravity.app"
agy-icon doctor
agy-icon presets
```

## 内置配色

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

## 程序坞缓存说明

macOS 会缓存正在运行进程的程序坞（Dock）图标。改完图标后，退出（`⌘Q`）正在运行的 Antigravity 窗口，再通过新启动器重新打开，程序坞图标就会刷新。

## 许可协议

MIT 协议。本项目为独立社区工具，与 Google 无关联，仓库内不包含任何 Google 图标素材或预编译二进制文件。
