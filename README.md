<div align="center">

<img src="icon.svg" alt="DSH Screen" width="72" height="72">

# DSH Screen

**A memory of your screen. Context for your AI.**

Films, articles, conversations, little discoveries.<br>
Keep the moments you choose to record within reach of your next conversation.

<p>
  <a href="https://github.com/codieh/dsh-screen"><img src="https://img.shields.io/badge/DSH-Plugin-4D6BFE?style=flat-square" alt="DeepSeek Harness plugin"></a>
  <a href="#get-started"><img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-52667A?style=flat-square" alt="macOS and Windows"></a>
  <a href="#a-memory-you-can-talk-to"><img src="https://img.shields.io/badge/recall-In_chat-4479A1?style=flat-square" alt="AI can query saved screen memories in chat"></a>
  <a href="https://github.com/codieh/dsh-screen/actions/workflows/ci.yml"><img src="https://github.com/codieh/dsh-screen/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
</p>

**English** &nbsp; / &nbsp; [简体中文](README.zh-CN.md)

[Explore](#a-memory-you-can-talk-to) &nbsp; / &nbsp; [Install](#get-started) &nbsp; / &nbsp; [Privacy](#your-memory-your-controls) &nbsp; / &nbsp; [Docs](#docs-and-development)

<img src="docs/hero-en.svg" alt="Illustration of screen moments becoming memories available in conversation" width="1120">

</div>

## A memory you can talk to

You saw something on your screen. Later, you want to come back to it, ask about it, or pick up where you left off, without explaining everything again.

**DSH Screen gives DeepSeek Harness a screen memory it can query and use.** While recording is on, it samples your screen and organizes selected moments into events with summaries and screenshot evidence. You can browse them yourself, or let your AI retrieve them during a conversation.

| Try asking | What the AI can draw on |
| :--- | :--- |
| “What was that film I was watching yesterday?” | Saved events and their cover images. |
| “Find the article I was reading about sleep.” | Relevant memories, searched by keywords and time. |
| “Help me compare the restaurants I looked at earlier.” | Recorded details to bring back into the conversation. |
| “These entries were all part of planning the same trip. Merge them.” | Existing events it can query and edit. |

No dedicated command to memorize. Ask naturally in a Harness conversation.

## More than a screenshot archive

**For you to revisit. For your AI to use.**

<table>
<tr>
<th width="33%" align="left">Recall in chat</th>
<th width="33%" align="left">Connect moments</th>
<th width="33%" align="left">See evidence</th>
</tr>
<tr>
<td valign="top">Relevant memories, brought into the conversation.</td>
<td valign="top">One experience can span several apps.</td>
<td valign="top">Events with summaries and screenshot evidence.</td>
</tr>
</table>

The point is not to count hours or turn every window switch into an entry. Reading a review, choosing a restaurant, and checking a map may all belong to one evening's plans. The model decides what to retain, connect, or skip.

**The timeline is one way in, not the whole product.** Native Harness tools let AI query events, request cover images when useful, and create, update, merge, or delete records. It can bring relevant memories into your conversation without the plugin inserting the entire journal into every message. Tool use follows Harness permissions and approvals.

## Get started

You need **DeepSeek Harness**, **Node.js 24+**, and an **image-capable model** configured in Harness. macOS and Windows 10 / 11 are supported.

### 1. Install

In the desktop app, open **Plugins → Add plugin** and paste:

```text
https://github.com/codieh/dsh-screen
```

The installer fetches and builds the plugin. If prompted to allow build scripts, review the internal package name `@local/dsh-screen-trail` and approve only if you trust it. Do not disable script approval globally.

Reload or restart as Harness requests, then open **DSH Screen** in the sidebar. In a Chinese interface, it is named **屏幕记录**.

### 2. Choose what to remember

Open **Settings**, choose your model and recording pace, and add any apps you want to exclude. Start recording, then switch to another window. Recording does not start automatically; pause it whenever you want.

On macOS, grant Screen Recording permission when prompted. On Windows, keep the desktop signed in and unlocked. The recorder's own panel is excluded; ordinary Harness chats can still be captured.

### 3. Browse, or just ask

Let a batch finish, or select **Analyse now** to organize collected images sooner. Browse events by date and open their screenshots, or ask your AI about your recorded history in a Harness conversation.

<details>
<summary><strong>Platforms and first use on macOS</strong></summary>

The macOS helper requires macOS 13 or newer; Harness may require a newer system. On first use, the plugin downloads a pinned helper release, verifies its source fingerprint, architecture and SHA-256, and caches it. Listing apps may also trigger preparation. No Xcode or Swift compiler is needed, and later use reuses the cache. Download or verification failures are reported; there is no local-compilation fallback.

The helper is **ad-hoc signed, not Developer ID signed or Apple-notarized**. macOS may block its first execution. Follow system security prompts only if you trust the source. The plugin does not remove quarantine attributes, disable Gatekeeper, or grant permissions. Accessibility and Input Monitoring are not required.

Windows uses system Windows PowerShell 5.1 and .NET Framework. Neither platform needs Screenpipe, FFmpeg, or a database server.

Platform guides: [macOS](docs/MACOS.md) · [Windows, Chinese](docs/WINDOWS.md).

</details>

<details>
<summary><strong>Other installation methods</strong></summary>

#### dsh web

```sh
dsh plugin --profile web add github:codieh/dsh-screen
```

Replace `web` if you use a different profile, then restart `dsh web` and refresh. Desktop users should install through the app to avoid selecting the wrong profile.

For `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED`, merge the **exact package named in the error** into the indicated profile's `pnpm-workspace.yaml`, preserving existing entries, then retry. For example:

```yaml
allowBuilds:
  '@local/dsh-screen-trail': true
```

#### Local source

```sh
git clone https://github.com/codieh/dsh-screen.git
cd dsh-screen
npm ci
npm run build
```

Enter the repository's absolute path in **Add plugin**, or run:

```sh
dsh plugin --profile web add /absolute/path/dsh-screen
```

Keep the directory, rebuild after source changes, and reload as the host requests.

#### Built packages

Download `dsh-screen-package` or `dsh-screen-windows-package` from a successful [CI run](https://github.com/codieh/dsh-screen/actions/workflows/ci.yml). Extract the outer ZIP and enter the `.tgz` file's absolute path in **Add plugin**. No local TypeScript build is needed.

Downloading Actions artifacts may require a GitHub login. A repository **Source code ZIP is not an installable plugin package**. The macOS capture helper is downloaded separately by the plugin on first use, not included in these packages.

</details>

## Your memory, your controls

**Start and pause recording yourself. Exclude apps. Delete what you no longer want to keep.**

App exclusions apply to the foreground app before a screenshot is generated. They do not hide background windows or retroactively remove existing images, queued analysis, or events. Manage them under **Settings → Privacy and exclusions → Manage**, then save your changes.

> **Stored locally does not mean fully offline.**
> Selected screenshots and app/window information are sent to your configured model service for analysis. Harness separately stores analysis conversations and attachments. Recalling cover images in chat also brings them into the model's context.

The plugin does not record audio or all-day video, run OCR or webpage-body extraction, or monitor keystrokes or the clipboard.

<details>
<summary><strong>Where records live, and what clearing deletes</strong></summary>

Data lives in `~/.dsh/screen-trail/` on macOS and `%USERPROFILE%\.dsh\screen-trail\` on Windows. Events and settings use `journal.sqlite`, shared JPEGs use `shots/`, and recent analysis diagnostics use `diagnostics/`.

Saved events are retained long-term. The temporary observation pool defaults to 80 entries; pending analysis has a separate capacity limit. Diagnostics may contain window titles and analysis text, so review them before sharing.

**Settings → Advanced → Delete records → Clear all**, followed by confirmation, stops tasks and removes the plugin's records, screenshots and diagnostics. Settings and session associations are preserved. **Harness conversations and attachment copies are not deleted with them.**

</details>

## Docs and development

[English details](docs/DETAIL.md) &nbsp; · &nbsp; [中文详细说明](docs/DETAIL.zh.md) &nbsp; · &nbsp; [macOS](docs/MACOS.md) &nbsp; · &nbsp; [Windows](docs/WINDOWS.md)

<details>
<summary><strong>Recording settings, builds and tests</strong></summary>

By default, sampling runs every **5 seconds**, analysis every **5 minutes**, with up to **20 representative images** per default batch. Sampling and analysis intervals are configurable; the image budget varies with the analysis period. Selection follows time distribution, not window-switch priority. Empty windows make no model call; a batch may produce no events.

Sampling and analysis intervals save automatically. Model, reasoning-effort and app-exclusion changes need explicit saving. Closing settings retains drafts on the current page, not across a reload. Plugin settings do not change Harness's global model selection.

Analysis uses a dedicated Harness conversation group. After **8 hours** without a new user or assistant message, the next analysis opens a new conversation. Existing chats and user-renamed groups are preserved. Harness manages conversation history and context compression.

Source is in `src/`; Harness loads compiled JavaScript from `dist/`. Builds also produce declarations and source maps.

```sh
npm ci
npm run typecheck
npm test
```

Tests build first and use simulated screens and model responses, not real recording or cloud-model calls. `npm pack` also builds automatically; with `--ignore-scripts`, run `npm run build` first.

</details>

---

<div align="center">

<strong>Your screen holds more than tasks.</strong><br>
<sub>Give your AI context for the life happening there.</sub>

[简体中文](README.zh-CN.md) &nbsp; · &nbsp; [Issues](https://github.com/codieh/dsh-screen/issues) &nbsp; · &nbsp; [Source](https://github.com/codieh/dsh-screen)

</div>
