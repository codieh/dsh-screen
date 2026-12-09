<div align="center">

# 屏幕记录

**DSH Screen · DeepSeek Harness Plugin**

让屏幕上的片段，成为可回看的事情。

[快速开始](#快速开始) · [工作方式](#工作方式) · [数据与隐私](#数据与隐私) · [开发](#开发)

![屏幕记录：从屏幕片段到活动时间线的功能示意，非真实记录](docs/hero.svg)

**macOS / Windows** &nbsp; · &nbsp; **原生采集** &nbsp; · &nbsp; **SQLite 本地存储** &nbsp; · &nbsp; **Harness 原生会话**

</div>

## 记录画面，也整理事情

屏幕记录是 DeepSeek Harness 的桌面活动记录插件。它按间隔采样主屏，将代表画面交给你选择的视觉模型，整理成带摘要与截图依据的活动时间线。

不是每次切换窗口都生成一条记录。模型结合画面和上下文，决定新建事件、延续已有事情、合并不同阶段，或忽略没有记录价值的片段。

| 回看一天 | 继续一件事 | 找到当时的画面 |
| :--- | :--- | :--- |
| 日期 Tab 与日期选择器，按天浏览活动。 | 由模型判断上下文，更新或合并已有事件。 | 打开封面与截图依据，查看记录来自哪里。 |

你也可以在 Harness 聊天中查询、修改、合并或删除事件。分析输入、模型回复和工具调用保留在宿主原生会话中，上下文管理交给 Harness。

## 快速开始

### 01 / 准备环境

需要 **DeepSeek Harness**、**Node.js 24+**，以及已在 Harness 中配置的**支持图片输入的模型**。

| 平台 | 采集方式 | 额外要求 |
| :--- | :--- | :--- |
| macOS | ScreenCaptureKit 原生画面流 | 满足宿主要求，辅助程序最低 macOS 13；首次使用需联网下载程序并授予屏幕录制权限 |
| Windows 10 / 11 | GDI 主屏采样 | 系统自带的 Windows PowerShell 5.1 与 .NET Framework |

无需另外安装 Screenpipe、FFmpeg 或数据库服务。Windows 的运行要求与限制见 [平台说明](docs/WINDOWS.md)。

### 02 / 安装插件

在桌面端 Harness 的**插件管理 → 添加插件**中输入：

```text
https://github.com/codieh/dsh-screen
```

若出现安装脚本授权提示，核对 `@local/dsh-screen-trail` 后，选择**允许这些脚本并重试**。安装会自动下载源码并构建，无需手动 clone；只应授权信任的包，不要关闭全局脚本审批。

完成后按宿主提示重新加载或重启，在侧栏打开**屏幕记录**。

macOS 首次需要采集程序时，插件自动从本仓库 Releases 下载固定版本，校验源码指纹、架构及 SHA-256 后缓存。无需自行下载文件，也无需安装 Xcode 或 Swift 编译器；后续使用缓存不再下载。读取应用排除列表也可能触发这一步。下载或校验失败会明确提示，可重试，不回退到本机编译。

辅助程序使用 **ad-hoc 临时签名，未经过 Developer ID 签名或 Apple 公证**。macOS 可能拦截首次运行；仅在确认来源可信时按系统安全提示处理。插件不会自动移除隔离标记、关闭 Gatekeeper 或授予录屏权限。详见 [macOS 分发说明](docs/MACOS.md)。

### 03 / 开始记录

1. 打开**设置**，按需选择模型、思考强度、采样间隔和分析周期。
2. 点击**开始记录**，macOS 按提示授权；Windows 保持桌面登录且解锁。随后切换到工作的窗口。
3. 等待自动分析，或点击**立即分析**，提前整理当前已采集的画面。
4. 切换日期回看活动，点击截图查看依据；不再需要采集时点击**暂停**。

插件默认不自动开始记录。记录面板自身不采集，普通 Harness 聊天窗口仍可采集。

<details>
<summary><strong>其他安装方式：dsh web / 本地源码 / 构建包</strong></summary>

#### dsh web

```sh
dsh plugin --profile web add github:codieh/dsh-screen
```

自定义 profile 请替换 `web`。安装后重启 `dsh web` 并刷新页面；桌面端请使用应用内插件管理器，避免安装到其他 profile。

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

从 [GitHub Actions](https://github.com/codieh/dsh-screen/actions/workflows/ci.yml) 的成功运行中下载 `dsh-screen-package` 或 `dsh-screen-windows-package`。解开外层 ZIP，在**添加插件**中输入其中 `.tgz` 文件的绝对路径，无需本地编译 TypeScript。

下载 Actions 产物可能需要登录 GitHub。仓库的 **Source code ZIP 不是插件安装包**；macOS 采集程序仍由插件首次使用时自动下载，不随这些包附带。

</details>

## 工作方式

**定时采样 → 重复过滤 → 选取代表画面 → 模型整理 → 保存事件**

| 默认节奏 | 行为 |
| :--- | :--- |
| **5 秒** | 采样一次主屏，可自定义为正整数秒。 |
| **5 分钟** | 整理一个批次，可在设置中调整周期。 |
| **最多 20 张** | 默认批次选取的代表图上限；预算随分析周期变化。 |

重复画面尽量复用，不按窗口切换优先选图。代表图按时间选取，再由模型判断活动意义；没有新候选的批次不调用模型，一批也可以不生成任何事件。它不录制全天视频或音频，不做 OCR、网页正文解析，不监听按键或剪贴板。

分析默认归入“屏幕记录”专属会话分组，距上一条消息满 **8 小时**后，下次分析开启新会话，而非按自然日切换。已有会话和用户自定义的分组名称不会因产品改名而重命名。

### 只留下你允许采集的应用

在**设置 → 隐私与排除 → 管理**中搜索并勾选应用，然后**保存更改**。名单只按前台应用判断，在生成截图前跳过；不检查后台窗口，也不会追溯删除已有截图或事件。新应用未出现时，先打开它，再刷新列表。

采样间隔与分析周期自动保存；模型、思考强度和排除名单分别显式保存。关闭设置保留当前页面草稿，但离开或重新加载页面前仍需保存。插件设置不修改 Harness 的全局模型选择。

## 数据与隐私

**本地保存，不等于全程离线。选中的代表图及应用、窗口信息会发送给你配置的模型服务。**

| 本地内容 | 位置 |
| :--- | :--- |
| 事件、观察、截图关联与设置 | `journal.sqlite` |
| 按内容哈希共享的 JPEG 截图 | `shots/` |
| 最近分析的输入、回复与错误诊断 | `diagnostics/` |

macOS 数据目录为 `~/.dsh/screen-trail/`；Windows 为 `%USERPROFILE%\.dsh\screen-trail\`。正式事件长期保留，临时观察默认保留 80 条，待分析队列另有容量控制。

**删除范围**：在**设置 → 高级 → 删除记录 → 清空**并确认，会停止任务，删除插件的记录、截图和诊断，保留设置与会话关联。Harness 单独保存的聊天与附件副本**不会一起删除**。

诊断可能包含窗口标题和画面分析内容，分享前请检查敏感信息。macOS 不要求辅助功能或输入监控权限。

## 开发

TypeScript 源码位于 `src/`，宿主执行 `dist/` 中的 JavaScript。构建同时生成类型声明与源码映射；运行时不依赖 TypeScript。

```sh
npm ci
npm run typecheck
npm test
```

`npm test` 会先构建，再运行使用模拟屏幕和模型的测试，不调用真实云端模型或实际录屏。分发用 `npm pack` 会自动构建；使用 `--ignore-scripts` 时需提前运行 `npm run build`。

---

<div align="center">

[中文详细说明](docs/DETAIL.zh.md) &nbsp; / &nbsp; [English Details](docs/DETAIL.md) &nbsp; / &nbsp; [Windows](docs/WINDOWS.md)

**DSH Screen** · 采集屏幕片段，回看实际做过的事情。

</div>
