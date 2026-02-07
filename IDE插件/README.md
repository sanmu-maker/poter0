# Poter - 提示词优化器

一款跨平台通用提示词优化插件，无缝兼容 VS Code、Cursor、Augment、Trae、Kiro、Windsurf 等主流 AI IDE 及 AI 编程插件。核心支持自定义 AI 模型，默认输出中文，同时兼容本地与云端主流模型，精准优化各 AI 编辑器输入框中的提示词内容。

## 核心特性

- **智能优化**：使用 AI 模型自动优化提示词，使其更加清晰、具体和有效
- **多模板支持**：内置多种优化模板（基础、专业、步骤化规划），支持自定义模板和模板覆盖
- **快捷操作**：通过快捷键（Ctrl+Alt+P / Cmd+Alt+P）一键优化剪贴板中的提示词
- **跨平台支持**：完美适配 Windows、macOS 和 Linux 系统
- **自定义模型**：支持 OpenAI、Claude、本地模型等任何兼容 OpenAI API 格式的模型
- **工作区感知**：自动分析当前工作区结构，提供更精准的优化建议
- **可视化配置**：全新的模板管理面板，轻松切换模板、管理 API 设置
- **撤销功能**：支持撤销优化操作，恢复原始提示词
- **焦点检测**：智能识别编辑器焦点，避免干扰正常编码
- **安全存储**：API Key 使用 VS Code SecretStorage 加密存储

## 使用方法

### 基本工作流程

1. **复制提示词**：在任意 AI 编辑器的输入框中选中并复制你的提示词（Ctrl+C / Cmd+C）
2. **触发优化**：按下快捷键 `Ctrl+Alt+P`（Windows/Linux）或 `Cmd+Alt+P`（macOS）
3. **自动处理**：插件会自动优化提示词并替换剪贴板内容
4. **粘贴使用**：在 AI 编辑器中粘贴（Ctrl+V / Cmd+V）优化后的提示词

### 命令面板

通过命令面板（Ctrl+Shift+P / Cmd+Shift+P）可以访问以下命令：

- `Poter: 优化提示词` - 手动触发优化流程
- `Poter: 停止优化` - 中断正在进行的优化
- `Poter: 撤销优化` - 恢复到优化前的内容
- `Poter: 打开配置面板` - 打开完整的模板和设置管理界面
- `Poter: 打开模板配置面板` - 打开模板管理界面
- `Poter: 选择模板` - 快速选择当前使用的优化模板

### 状态栏按钮

状态栏右下角的 "Poter" 按钮显示当前状态：

- `$(symbol-keyword) Poter` - 就绪状态，点击打开配置/模板面板
- `$(sync~spin) Poter` - 优化中... 点击可停止

## 模板管理

Poter 引入了强大的模板系统，适应不同场景的好伴侣：

### 内置模板
- **基础优化**：简洁明了，适合日常对话，将泛泛而谈的提示词转换为精准、具体的描述
- **专业优化**：精准具体，添加量化标准和明确参数，适合需要精准描述的复杂任务
- **步骤化规划**：将模糊需求分解为具体执行步骤，让 AI 按步骤完成复杂工作

### 自定义模板
您可以在配置面板中创建自己的提示词模板，定义专属的系统提示词（System Prompt）。

### 模板覆盖
支持对内置模板进行覆盖修改，保留内置模板的同时自定义其行为。

## 配置说明

### 首次使用

1. 点击状态栏的 "Poter" 按钮或执行 `Poter: 打开配置面板` 命令
2. 在 **API** 标签页配置：
   - **API Base URL**：AI 服务的端点地址（默认：OpenAI）
   - **模型名称**：使用的模型（如 gpt-4, deepseek-coder 等）
   - **API Key**：您的 API 密钥（安全存储，不会明文显示）
3. 点击 "测试连接" 验证网络和 Key 是否正常
4. 点击 "保存 API 配置"

### VS Code 设置 (settings.json)

在 VS Code 设置中可以配置以下选项：

- `poter.api.baseUrl`：AI API 基础 URL（默认：https://api.openai.com/v1）
- `poter.api.model`：AI 模型名称（默认：gpt-4）
- `poter.prompts.system`：系统提示词（默认为空）
- `poter.ui.enableNotifications`：是否显示通知（默认：true）
- `poter.behavior.restoreClipboard`：是否恢复剪贴板（默认：true）
- `poter.behavior.enableUndo`：是否启用撤销（默认：true）
- `poter.behavior.maxPromptChars`：提示词最大字符限制（默认：60000）
- `poter.behavior.terminalScope`：终端作用域（默认：all）
  - `all`：在所有支持的编辑器和终端中生效
  - `terminalOnly`：仅在终端中生效
  - `disableTerminal`：禁用终端支持，仅在编辑器中生效
- `poter.context.enableWorkspaceIndex`：是否启用工作区索引（默认：true）
- `poter.context.workspaceIndexMaxFiles`：索引最大文件数（默认：2000）
- `poter.context.workspaceIndexMaxChars`：索引最大字符数（默认：60000）
- `poter.context.workspaceIndexExcludeGlobs`：排除的 glob 模式（默认：node_modules, .git, dist, build, .vscode, out）

## 技术架构

### 核心模块

- **CommandHandler**：命令处理器，协调优化流程的各个步骤
- **ClipboardManager**：剪贴板管理器，支持剪贴板恢复和撤销
- **PromptBuilder**：提示词构建器，结合工作区上下文构建优化提示词
- **AIClient**：AI 客户端，支持多种 AI 模型 API
- **ResponseParser**：响应解析器，解析 AI 返回的优化结果
- **WorkspaceAnalyzer**：工作区分析器，分析当前工作区结构
- **FocusDetector**：焦点检测器，智能识别编辑器焦点
- **ConfigManager**：配置管理器，管理 API 配置和用户设置
- **TemplateStore**：模板存储，管理内置和自定义模板
- **StatusBar**：状态栏，显示当前优化状态
- **ErrorHandler**：错误处理器，统一处理各种错误情况

### 优化流程

1. 焦点检测：确保不在编辑器中执行
2. 状态检查：防止重复触发
3. 全选复制：获取输入框内容
4. 构建提示词：结合工作区上下文和模板
5. 调用 AI API：发送优化请求
6. 解析响应：提取优化结果
7. 粘贴结果：替换输入框内容
8. 剪贴板恢复：恢复原始剪贴板内容（可选）

## 常见问题

### Q: 为什么快捷键没有响应？
A: 确保焦点不在编辑器中。Poter 设计为在 AI 输入框等非编辑器区域使用。如果在代码编辑器中按下，插件会忽略以免干扰编码。

### Q: API Key 存在哪里？
A: API Key 使用 VS Code 的 SecretStorage 存储，这是加密且安全的，不保存在普通配置文件中。

### Q: 如何支持 DeepSeek / Claude / Ollama？
A: 只要服务商提供兼容 OpenAI 格式的接口（通常是 `/v1/chat/completions`），填入对应的 Base URL 和 Model 即可。对于 Ollama，通常是 `http://localhost:11434/v1`。

### Q: 如何撤销优化？
A: 使用快捷键 `Ctrl+Alt+Q`（Windows/Linux）或 `Cmd+Alt+Q`（macOS），或通过命令面板执行 `Poter: 撤销优化`。

### Q: 支持哪些 AI 模型？
A: 支持任何兼容 OpenAI API 格式的模型，包括但不限于：
- OpenAI（GPT-4, GPT-3.5 等）
- Anthropic Claude（通过兼容接口）
- DeepSeek
- 本地模型（Ollama, LM Studio 等）

### Q: 工作区分析有什么用？
A: 工作区分析会自动分析当前项目的目录结构和文件内容，将这些上下文信息添加到提示词中，帮助 AI 更好地理解项目背景，提供更精准的优化建议。

## 开发

### 构建项目

```bash
# 安装依赖
npm install

# 编译 TypeScript
npm run compile

# 打包扩展
npx vsce package
```

### 运行测试

```bash
# 运行测试
npm test

# 运行 lint
npm run lint
```

## 贡献

欢迎提交 Issue 和 Pull Request！

## 许可证

MIT
