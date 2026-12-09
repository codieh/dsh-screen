<div align="center">

<img src="icon.svg" alt="DSH Screen" width="72" height="72">

# 屏幕记录

**DSH Screen**<br>
<sub>DeepSeek Harness 的屏幕活动记录插件</sub>

记录屏幕上的片段，回看实际做过的事情。

<p>
  <a href="https://github.com/codieh/dsh-screen"><img src="https://img.shields.io/badge/DSH-Plugin-4D6BFE?style=flat-square" alt="DeepSeek Harness 插件"></a>
  <a href="#开始使用"><img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-52667A?style=flat-square" alt="支持 macOS 与 Windows"></a>
  <a href="#数据与你"><img src="https://img.shields.io/badge/storage-SQLite-4479A1?style=flat-square&amp;logo=sqlite&amp;logoColor=white" alt="SQLite 本地存储"></a>
  <a href="https://github.com/codieh/dsh-screen/actions/workflows/ci.yml"><img src="https://github.com/codieh/dsh-screen/actions/workflows/ci.yml/badge.svg" alt="CI 实际运行状态"></a>
</p>

[使用](#开始使用) &nbsp; / &nbsp; [能力](#不止保存画面) &nbsp; / &nbsp; [隐私](#数据与你) &nbsp; / &nbsp; [开发](#开发与文档)

<img src="docs/hero.svg" alt="从屏幕片段到活动时间线的功能示意，非真实界面与记录" width="1120">

<sub>功能示意，非真实界面与用户记录。</sub>

</div>

## 不止保存画面

**屏幕记录将定时采样的屏幕片段，交给你选择的视觉模型，整理成带摘要与截图依据的活动时间线。**

<table>
<tr>
<th width="33%" align="left">按天回看</th>
<th width="33%" align="left">围绕目标</th>
<th width="33%" align="left">截图依据</th>
</tr>
<tr>
<td valign="top">切换日期，一天的活动集中浏览。</td>
<td valign="top">由模型决定保留、延续、合并或忽略。</td>
<td valign="top">事件附带截图，随时回到当时画面。</td>
</tr>
</table>

**在原生会话中分析。** 输入、模型回复和工具调用保留在 Harness 会话里，上下文管理交给宿主；也可以直接在聊天中查询、修改、合并或删除事件。

**按自己的节奏记录。** 采样间隔、分析周期、模型与思考强度可配置；排除名单让指定的前台应用跳过截图。

## 开始使用

需要 **DeepSeek Harness**、**Node.js 24+**，以及在宿主中配置好的**支持图片输入的模型**。支持 macOS 与 Windows 10 / 11，无需另外安装 Screenpipe、FFmpeg 或数据库服务。

### 1. 安装

在 Harness 桌面端打开 **插件管理 → 添加插件**，粘贴仓库地址：

```text
https://github.com/codieh/dsh-screen
```

安装器会下载源码并构建，无需手动 clone。出现脚本授权提示时，核对内部包名 `@local/dsh-screen-trail`，仅在信任来源时选择**允许这些脚本并重试**，不要关闭全局脚本审批。

安装完成后按宿主提示重新加载或重启，在侧栏打开**屏幕记录**。

### 2. 开始记录

在**设置**中选择模型与记录节奏，点击**开始记录**，随后切换到实际工作的窗口。macOS 按系统提示授予屏幕录制权限；Windows 保持桌面已登录且解锁。

插件默认不会自动开始记录。记录面板自身不采集，普通 Harness 聊天窗口仍可采集。

### 3. 回看一天

等待自动分析，或点击**立即分析**提前整理当前已采集的画面。通过日期 Tab 回看活动，点击封面浏览截图，展开详情查看依据。不再需要采集时，点击**暂停**。

<details>
<summary><strong>系统要求与 macOS 首次运行</strong></summary>

| 平台 | 采集方式 | 要求 |
| :--- | :--- | :--- |
| macOS | ScreenCaptureKit 原生画面流 | 满足宿主要求，辅助程序最低 macOS 13；首次使用需联网下载程序并授予屏幕录制权限 |
| Windows 10 / 11 | GDI 主屏采样 | 系统自带的 Windows PowerShell 5.1 与 .NET Framework |

macOS 首次需要采集程序时，插件自动从本仓库 Releases 下载固定版本，校验源码指纹、架构及 SHA-256 后缓存。无需自行下载，也无需安装 Xcode 或 Swift 编译器；后续使用缓存不再下载。读取应用排除列表也可能触发这一步。下载或校验失败会明确提示，可重试，不回退到本机编译。

辅助程序使用 **ad-hoc 临时签名，未经过 Developer ID 签名或 Apple 公证**。macOS 可能拦截首次运行；仅在确认来源可信时按系统安全提示处理。插件不会自动移除隔离标记、关闭 Gatekeeper 或授予录屏权限，也不要求辅助功能或输入监控权限。

平台细节：[macOS](docs/MACOS.md) · [Windows](docs/WINDOWS.md)。

</details>

<details>
<summary><strong>其他安装方式：dsh web / 本地源码 / 构建包</strong></summary>

#### dsh web

```sh
dsh plugin --profile web add github:codieh/dsh-screen
```

自定义 profile 请替换 `web`。安装后重启 `dsh web` 并刷新页面。桌面端使用应用内插件管理器，避免安装到其他 profile。

若出现 `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED`，在报错指定 profile 的 `pnpm-workspace.yaml` 中合并**报错列出的具体包**，保留原有配置后重试。例如：

```yaml
allowBuilds:
  '@local/dsh-screen-trail': true
```

#### 本地源码

```sh
git clone https://github.com/codieh/dsh-screen.git
cd dsh-screen
npm ci
npm run build
```

在桌面端**添加插件**中输入仓库的绝对路径。`dsh web` 使用：

```sh
dsh plugin --profile web add /absolute/path/dsh-screen
```

安装后按宿主提示重新加载，并保留本地目录。修改源码后重新构建。

#### 已构建的安装包

从 [GitHub Actions](https://github.com/codieh/dsh-screen/actions/workflows/ci.yml) 的成功运行中下载 `dsh-screen-package` 或 `dsh-screen-windows-package`，解开外层 ZIP，在**添加插件**中输入其中 `.tgz` 文件的绝对路径，无需本地编译 TypeScript。

下载 Actions 产物可能需要登录 GitHub。仓库的 **Source code ZIP 不是插件安装包**；macOS 采集程序仍由插件首次使用时自动下载，不随这些包附带。

</details>

## 怎样整理成记录

**定时采样 → 重复过滤 → 选取代表画面 → 模型整理 → 保存事件**

默认设置：

| 采样间隔 | 分析周期 | 代表图上限 |
| :--- | :--- | :--- |
| **5 秒** | **5 分钟** | **20 张** |

采样间隔可设为正整数秒，分析周期也可调整；代表图预算随分析周期变化。重复画面尽量复用，选图按时间分布，不因窗口切换而优先。模型根据画面与上下文决定如何记录，允许整批不生成事件；没有新候选的批次不调用模型。

分析默认归入“屏幕记录”专属会话分组。距上一条消息满 **8 小时**后，下次分析开启新会话，而非按自然日切换。已有会话与用户自定义的分组名保持原样。

<details>
<summary><strong>设置如何保存，排除名单如何生效？</strong></summary>

采样间隔与分析周期自动保存；模型、思考强度和排除名单分别显式保存。关闭设置保留当前页面草稿，但离开或重新加载页面前仍需保存。插件设置不修改 Harness 的全局模型选择。

在**设置 → 隐私与排除 → 管理**中搜索并勾选应用，再**保存更改**。新应用未出现时，先打开它，再刷新列表。

名单只按前台应用判断，在生成截图前跳过；不检查或遮挡后台窗口，也不追溯删除已有截图、待分析内容或事件。

</details>

## 数据与你

> **本地存储，不等于全程离线。**
> 选中的代表图及应用、窗口信息会发送给你配置的模型服务。分析会话与附件由 Harness 另行保存。

插件不录制全天视频或音频，不做 OCR、网页正文解析，不监听按键或剪贴板。

| 保存内容 | 本地文件 |
| :--- | :--- |
| 事件、观察、截图关联与设置 | `journal.sqlite` |
| 按内容哈希共享的 JPEG 截图 | `shots/` |
| 最近分析的输入、回复与错误诊断 | `diagnostics/` |

数据目录：macOS 为 `~/.dsh/screen-trail/`，Windows 为 `%USERPROFILE%\.dsh\screen-trail\`。正式事件长期保留，临时观察默认保留 80 条，待分析队列另有容量控制。诊断可能包含窗口标题和画面分析内容，分享前请检查敏感信息。

**清空记录：** 在**设置 → 高级 → 删除记录 → 清空**并确认，会停止任务并删除插件的记录、截图和诊断，保留设置与会话关联。**Harness 单独保存的聊天与附件副本不会一起删除。**

## 开发与文档

[中文详细说明](docs/DETAIL.zh.md) &nbsp; · &nbsp; [English Details](docs/DETAIL.md) &nbsp; · &nbsp; [macOS](docs/MACOS.md) &nbsp; · &nbsp; [Windows](docs/WINDOWS.md)

<details>
<summary><strong>构建、测试与打包</strong></summary>

TypeScript 源码位于 `src/`，宿主执行 `dist/` 中的 JavaScript。构建同时生成类型声明与源码映射；运行时不依赖 TypeScript。

```sh
npm ci
npm run typecheck
npm test
```

`npm test` 会先构建，再运行使用模拟屏幕和模型的测试，不调用真实云端模型或实际录屏。分发用 `npm pack` 会自动构建；使用 `--ignore-scripts` 时需提前运行 `npm run build`。

</details>

---

<div align="center">

<strong>DSH Screen</strong><br>
<sub>为 DeepSeek Harness 留下工作轨迹。</sub>

[报告问题](https://github.com/codieh/dsh-screen/issues) &nbsp; · &nbsp; [查看源码](https://github.com/codieh/dsh-screen)

</div>
