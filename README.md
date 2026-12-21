# dsh-model-hider（模型隐藏工具）

**暂时隐藏不用的模型组，让模型列表回归清爽。**

「模型」设置页里一块块排列的模型组（DeepSeek、千问、ChatGPT……）攒多了以后，模型选择器又长又难找。这个插件把暂时用不到的整组一键隐藏：它们从「模型」设置页和对话框的模型列表里立刻消失，配置、密钥、模型定义原样保留，随时一键恢复。

- **隐藏 / 恢复** — 左侧栏「模型组管理」里每个块一个开关。绿色滑块在右 = 显示中；灰色滑块在左 = 已隐藏。
- **不碰配置** — 只改“显不显示”，不动 API 密钥、base URL 和模型定义。
- **派生组同步** — 依赖 provider 目录的派生组（如自动识图孪生组）会跟着一起撤掉/恢复。
- **状态持久** — 隐藏集合存在插件自己的设置命名空间（`dsh-model-hider`），重启后保留。

## 为什么用它

| 痛点 | 插件怎么解决 |
| --- | --- |
| 模型列表太长，常用模型被淹没 | 隐藏暂时不用的整组，列表只剩当前需要的 |
| 「模型」设置页块块堆叠，找配置要滚很久 | 隐藏后页面只剩活跃组，管理页本身也变清爽 |
| 想临时换个环境试模型，又不想删配置 | 一键隐藏、一键恢复，配置零改动 |
| 隐藏后担心派生组（自动识图）残留 | 隐藏/恢复时广播 `llm/adapters-updated`，派生组同步撤掉 |
| 每次开关都要重启 | 全部走宿主设置存储，实时生效，无需重启 |

## 界面

- 入口在**左侧栏**（闭眼图标那一行），不占设置页空间。
- 每个模型组一张卡片：组名 + provider id + 状态（显示中/已隐藏）+ 开关。
- 列表与「模型」页同一判据：只列**已配置**的 provider，纯内置目录项不会混进来。
- 已隐藏的组沉底保留，随时可恢复，不会被误删。

## 原理

- **宿主半边**（`index.js`）：包住真实 LLM registry 的 `listProviders()` / `listConfigurableProviders()`，按 `hidden` 集合过滤 provider id。隐藏集合变化时广播 `llm/adapters-updated`，让派生组插件立即重排。
- **浏览器半边**（`client.js`）：注册左侧栏入口（`sidebar.panellist`）+ 主面板页（`main` key `model-groups`），每组一个开关。读 `settings.describe()` / `llm.listProviders()` / `llm.listConfigurableProviders()`，开关写入插件设置命名空间。
- 全部变更走宿主设置存储，**实时生效，无需重启**。

## 安装

### 从插件市场安装（推荐）

在 DeepSeek Harness 的插件市场（左侧栏「插件市场」）搜索 **dsh-model-hider**，点击安装即可，无需手动改配置。

### 从官方安装入口安装

打开 DeepSeek Harness 的「插件」页 →「添加插件」，输入本插件的名称**dsh-model-hider**或GitHub仓库地址：[https://github.com/Xinghe607/dsh-model-hider](https://github.com/Xinghe607/dsh-model-hider)。然后点击「安装」。从 GitHub 仓库安装需要本机已安装 Git（Windows 可先运行 `winget install Git.Git` 安装）。

### 使用你的Agent安装

向你的Agent发送如下指令：

> 帮我安装 DeepSeek Harness 插件 dsh-model-hider，源码在 https://github.com/Xinghe607/dsh-model-hider 。请把它装进 desktop profile，并把插件文件夹放到一个稳定位置，最后重启 DeepSeek Harness。

你的Agent会自动完成安装。

> 注意：最好使用DeepSeek Harness完成安装。
### 手动安装（desktop profile）

1. 把本包放在稳定位置，例如 C 盘某个固定文件夹（如 `C:\dsh-plugins\dsh-model-hider`）。
2. 在 `%DSH_HOME%\profiles\desktop\package.json` 的 `dependencies` 加：
   `"@local/dsh-model-hider": "link:C:/dsh-plugins/dsh-model-hider"`
   并在 `dsh.profile.bundles` 追加 `"@local/dsh-model-hider"`。
3. 在 profile 目录跑 `pnpm install`（若 pnpm store 不可用，就建一个 `node_modules/@local/dsh-model-hider` junction 指向本文件夹）。
4. 重启 DSH。

> 注意：本包依赖 `@deepseek-ai/schemastery`（宿主侧 Config schema 用），已在包内 `node_modules` 自带，无需额外安装。


## 关于（About）

- **名称**：dsh-model-hider，中文名「模型隐藏工具」。
- **作者**：Xinghe607。本插件由作者本人与 DeepSeek V4.1 Flash、Xing4.1-Preview 共同编写，完全开源。
- **协议**：MIT，源码与 Issue 都在本仓库，欢迎提 Issue 和 PR。
- **灵感**：模型组越攒越多时，模型选择器又长又难找；想临时换个环境试模型，又不想删配置——于是做了这个插件。
- **范围**：只做“显不显示”，不碰密钥、base URL 和模型定义；派生组（自动识图等）会跟着一起撤掉/恢复。
## 许可

MIT

## 作者声明
本插件完全开源，由作者本人，DeepSeek V4.1 Flash，Xing4.1-Preview共同编写。
