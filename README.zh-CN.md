<div align="center">

<img src="icon.svg" alt="DSH Screen" width="72" height="72">

# 屏幕记录

**留下屏幕里的经历，让 AI 理解你的上下文。**

电影、文章、聊天、偶然看到的小发现。<br>
你选择记录的生活片段，也可以成为下一次对话的上下文。

<p>
  <a href="https://github.com/codieh/dsh-screen"><img src="https://img.shields.io/badge/DSH-Plugin-4D6BFE?style=flat-square" alt="DeepSeek Harness 插件"></a>
  <a href="#开始使用"><img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-52667A?style=flat-square" alt="支持 macOS 与 Windows"></a>
  <a href="#可以在对话中唤起的记忆"><img src="https://img.shields.io/badge/recall-In_chat-4479A1?style=flat-square" alt="AI 可在对话中查询屏幕记忆"></a>
  <a href="https://github.com/codieh/dsh-screen/actions/workflows/ci.yml"><img src="https://github.com/codieh/dsh-screen/actions/workflows/ci.yml/badge.svg" alt="CI 实际运行状态"></a>
</p>

[English](README.md) &nbsp; / &nbsp; **简体中文**

[了解](#可以在对话中唤起的记忆) &nbsp; / &nbsp; [安装](#开始使用) &nbsp; / &nbsp; [隐私](#你的记忆由你掌握) &nbsp; / &nbsp; [文档](#文档与开发)

<img src="docs/hero.svg" alt="屏幕片段成为可回看、可在对话中查询的记忆的插画" width="1120">

</div>

## 可以在对话中唤起的记忆

屏幕上曾经出现过一些东西。后来，你想重新找到它、问问它，或接着聊下去，却不想再从头解释一遍。

**屏幕记录为 DeepSeek Harness 提供可以查询、可以使用的屏幕记忆。** 开启记录后，它按间隔采样屏幕，由视觉模型把选中的片段整理为带摘要和截图依据的事件。你可以自己回看，也可以让 AI 在对话中按需调用。

| 试着这样问 | AI 可以用到什么 |
| :--- | :--- |
| “昨天看的那部电影叫什么？” | 已保存的事件，以及需要时获取的封面图。 |
| “帮我找找刚才读的那篇睡眠文章。” | 按关键词和时间查询相关记忆。 |
| “比较一下我刚才看过的几家餐厅。” | 把记录中的细节带回当前对话。 |
| “这几条都是在计划同一次旅行，合并一下。” | 查询已有事件，再修改或合并记录。 |

不需要记住专用命令，在 Harness 对话中自然地问就可以。

## 不只是截图存档

**既能让你回看，也能让 AI 使用。**

<table>
<tr>
<th width="33%" align="left">在对话中想起</th>
<th width="33%" align="left">把片段联系起来</th>
<th width="33%" align="left">看到原始画面</th>
</tr>
<tr>
<td valign="top">对话需要时，AI 可以主动查询相关记忆。</td>
<td valign="top">跨页面、跨应用的同一段经历，可由模型延续或合并。</td>
<td valign="top">按天浏览事件，打开摘要背后的截图依据。</td>
</tr>
</table>

重点不是统计用了多少小时，也不是每切一次窗口就多一条记录。看评价、挑餐厅、查地图，可能都属于同一个晚上的计划。由模型判断哪些值得留下、哪些需要联系起来、哪些可以略过。

**时间线只是入口之一，不是产品的全部。** 通过 Harness 原生工具，AI 可以查询事件、按需获取封面图，以及新增、修改、合并或删除记录。不需要插件在每条消息中塞入整份历史，也能把相关记忆带入对话。工具调用遵循宿主的权限与审批。

## 开始使用

需要 **DeepSeek Harness**、**Node.js 24+**，以及宿主中已配置的**支持图片输入的模型**。支持 macOS 与 Windows 10 / 11。

### 1. 安装

在 Harness 桌面端打开**插件管理 → 添加插件**，粘贴：

```text
https://github.com/codieh/dsh-screen
```

安装器会下载源码并构建。出现脚本授权提示时，核对内部包名 `@local/dsh-screen-trail`，仅在信任来源时允许脚本并重试，不要关闭全局脚本审批。

完成后按宿主提示重新加载或重启，在侧栏打开**屏幕记录**。

### 2. 选择想留下的片段

打开**设置**，选择模型和记录节奏，添加不想采集的应用。点击**开始记录**后切换到其他窗口；插件默认不会自动开始记录，也可以随时暂停。

macOS 按系统提示授予屏幕录制权限，Windows 保持桌面已登录且解锁。记录面板自身不采集，普通 Harness 聊天窗口仍可采集。

### 3. 自己回看，或直接问 AI

等待一批分析完成，或点击**立即分析**提前整理已采集的画面。切换日期浏览事件、打开截图，或者直接在 Harness 对话中询问已记录的经历。

<details>
<summary><strong>平台要求与 macOS 首次运行</strong></summary>

macOS 辅助程序最低支持 macOS 13，宿主可能有更高要求。首次使用时，插件下载固定版本的采集程序，校验源码指纹、架构及 SHA-256 后缓存。读取应用列表也可能触发准备。无需 Xcode 或 Swift 编译器，后续复用缓存。下载或校验失败会明确提示，不回退到本机编译。

辅助程序使用 **ad-hoc 临时签名，未经过 Developer ID 签名或 Apple 公证**，首次执行可能被 macOS 拦截。仅在确认来源可信时按系统安全提示处理。插件不会移除隔离标记、关闭 Gatekeeper 或授予权限，也不要求辅助功能或输入监控权限。

Windows 使用系统自带的 Windows PowerShell 5.1 与 .NET Framework。两平台均无需另外安装 Screenpipe、FFmpeg 或数据库服务。

平台说明：[macOS](docs/MACOS.md) · [Windows](docs/WINDOWS.md)。

</details>

<details>
<summary><strong>其他安装方式</strong></summary>

#### dsh web

```sh
dsh plugin --profile web add github:codieh/dsh-screen
```

自定义 profile 请替换 `web`，随后重启 `dsh web` 并刷新页面。桌面端通过应用内插件管理器安装，避免装到其他 profile。

若出现 `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED`，在报错指定 profile 的 `pnpm-workspace.yaml` 中合并**报错列出的具体包**，保留已有配置后重试。例如：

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

在**添加插件**中输入仓库绝对路径，或执行：

```sh
dsh plugin --profile web add /absolute/path/dsh-screen
```

保留本地目录，修改源码后重新构建，并按宿主提示重新加载。

#### 已构建的安装包

从成功的 [CI 运行](https://github.com/codieh/dsh-screen/actions/workflows/ci.yml) 下载 `dsh-screen-package` 或 `dsh-screen-windows-package`，解开外层 ZIP，在**添加插件**中输入其中 `.tgz` 文件的绝对路径，无需本地编译 TypeScript。

下载 Actions 产物可能需要登录 GitHub。仓库的 **Source code ZIP 不是插件安装包**。macOS 采集程序仍由插件首次使用时单独下载，不随这些包附带。

</details>

## 你的记忆，由你掌握

**自己决定何时开始、何时暂停，哪些应用不采集，以及哪些记录不再保留。**

排除名单在生成截图前判断前台应用；不会隐藏后台窗口，也不追溯删除已有图片、待分析内容或事件。在**设置 → 隐私与排除 → 管理**中选择应用并保存。

> **本地存储，不等于全程离线。**
> 选中的截图及应用、窗口信息会发送给你配置的模型服务进行分析。Harness 另行保存分析会话与附件；对话中调取封面图时，图片也会进入模型上下文。

插件不录制音频或全天视频，不做 OCR、网页正文解析，不监听按键或剪贴板。

<details>
<summary><strong>记录保存在哪里，清空会删除什么？</strong></summary>

macOS 数据目录为 `~/.dsh/screen-trail/`，Windows 为 `%USERPROFILE%\.dsh\screen-trail\`。事件与设置在 `journal.sqlite`，共享 JPEG 在 `shots/`，最近分析的诊断在 `diagnostics/`。

正式事件长期保留，临时观察默认保留 80 条，待分析另有容量控制。诊断可能包含窗口标题和分析内容，分享前请检查敏感信息。

在**设置 → 高级 → 删除记录 → 清空**并确认，会停止任务，删除插件的记录、截图和诊断，保留设置及会话关联。**Harness 单独保存的聊天与附件副本不会一起删除。**

</details>

## 文档与开发

[中文详细说明](docs/DETAIL.zh.md) &nbsp; · &nbsp; [English details](docs/DETAIL.md) &nbsp; · &nbsp; [macOS](docs/MACOS.md) &nbsp; · &nbsp; [Windows](docs/WINDOWS.md)

<details>
<summary><strong>记录设置、构建与测试</strong></summary>

默认每 **5 秒**采样，每 **5 分钟**分析一批，默认批次最多选 **20 张代表图**。采样间隔与分析周期可配置，图片预算随周期变化。选图按时间分布，不优先窗口切换；空窗口不调用模型，一批也可以不生成事件。

采样间隔与分析周期自动保存；模型、思考强度和排除名单需显式保存。关闭设置只保留当前页面草稿，重新加载前仍需保存。插件不会修改 Harness 的全局模型选择。

分析使用专属 Harness 会话分组。距上一条用户或模型消息满 **8 小时**后，下次分析才新建会话。已有聊天和用户修改过的分组名保留；会话历史与上下文压缩由宿主管理。

源码位于 `src/`，宿主加载 `dist/` 中的 JavaScript，构建同时生成类型声明和源码映射。

```sh
npm ci
npm run typecheck
npm test
```

测试先构建，再使用模拟屏幕和模型回复，不实际录屏或调用云端模型。`npm pack` 会自动构建；使用 `--ignore-scripts` 时需先运行 `npm run build`。

</details>

---

<div align="center">

<strong>屏幕里不只有任务，也有生活。</strong><br>
<sub>让 AI 理解发生在这里的经历。</sub>

[English](README.md) &nbsp; · &nbsp; [报告问题](https://github.com/codieh/dsh-screen/issues) &nbsp; · &nbsp; [查看源码](https://github.com/codieh/dsh-screen)

</div>
