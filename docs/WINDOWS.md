# Windows 分支

分支：`codex/windows-support`。保留 macOS 的 ScreenCaptureKit 后端，Windows 自动选择 PowerShell/.NET 后端；选图、事件工具、模型分析、SQLite、日期 Tab 和重试流程共用。

## 运行

- Windows 10 1703 或更新版本、Windows 11，使用已登录、解锁的交互式桌面；不作为 Session 0 系统服务运行。
- DeepSeek Harness 的 Node.js 运行时需要 24 或更新版本。
- Windows PowerShell 5.1、.NET Framework 4.6 或更新版本。辅助程序使用系统程序集，不要求安装 Swift 或额外截图工具。
- 从源码安装时先运行 `npm ci` 和 `npm run build`，再将该目录加入 Harness。

后端从 SystemRoot 定位 Windows PowerShell，用参数数组传递脚本路径，不拼接 shell 命令。`-ExecutionPolicy Bypass` 仅作用于此子进程；不修改机器或用户的执行策略。组织策略仍可能拒绝执行，错误会进入现有采集错误与恢复流程。

## 采集

一个隐藏的 PowerShell 子进程加载 C# 辅助程序，按配置间隔采样主屏。窗口上下文来自前台窗口的标题、进程名、PID 和窗口句柄。画面通过 System.Drawing/GDI 复制、缩放、编码 JPEG，并输出 SHA-256 与 RGBA 缩略图；像素和窗口上下文相同的采样仅报告空闲，不重复编码 JPEG。记录面板的窗口标题标记在截图前排除。

输入桌面不可用、锁屏或进入安全桌面时进入等待；发现默认交互式桌面恢复后，由共享控制器重建流。检测到采样长时间中断也重新建立观察边界，避免把休眠间隔记作连续停留。只采主屏，不包含音频或键盘、剪贴板采集。

## 应用排除与诊断

应用列表来自可见窗口，身份为 `win32:` 加可执行文件绝对路径（大小写归一化）；PID 不作为排除身份。API 沿用 `bundleId` 字段承载该身份，本地去重使用它，模型输入不包含它。移动或更新导致可执行文件路径变化时，需要重新勾选。

排除名单在复制屏幕像素之前判断，通过同一个进程的 stdin 更新；只影响后续采集，不清除历史或取消分析。截图后再次确认窗口和规则，切换竞态产生的帧会丢弃。排除的是前台应用出现时的整次采样，不遮挡其他应用前台时可见的后台窗口。

前台窗口暂不可用时跳过并记录 `capture.native_diagnostic`，不伪造“桌面”活动。正常采样记录 `capture.sample` 的 `durationMs` 和 `jpegBytes`；错误保留 Windows 错误码，交给现有自动恢复机制。DPI 使用采样线程的 Per Monitor V2 模式，设置失败明确报错。无需管理员权限；若系统拒绝查询应用身份，会报告错误而不是绕过排除规则。

保持一个 PowerShell 进程，不逐帧启动命令；两次采样之间按剩余间隔等待。这里只减少不必要唤醒，不承诺未经实测的 CPU、内存或耗电数值。

截图、事件和设置保存在 `%USERPROFILE%\.dsh\screen-trail\`，不与 macOS 的用户目录自动同步；数据库结构保持一致。Windows 无 macOS 式录屏授权入口，面板使用对应的平台说明。

## 验证

本次本地环境是 macOS，运行类型检查、公共流程与 Windows 协议模拟测试。Windows CI 另运行本平台协议测试，并调用 `node scripts/windows-self-check.mjs`：加载 C#，编码内存合成图像，再由实际 JS 解码器校验指纹与协议，不采集 CI 桌面。

Windows 实机还需验证正常桌面截图、中文标题与路径、100%/150%/200% 缩放、名单热更新、手动截图拒绝、锁定/解锁、休眠/恢复以及暂停后不再重启。本分支未在本地执行这些实机操作；CI 合成自测也不读取桌面。

实现依据：[Graphics.CopyFromScreen](https://learn.microsoft.com/en-us/dotnet/api/system.drawing.graphics.copyfromscreen)、[OpenInputDesktop](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-openinputdesktop)、[PowerShell Add-Type](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/add-type?view=powershell-5.1)。
