/**
 * Poter 提示词优化器 - 常量定义
 */

/**
 * 默认配置
 */
export const DEFAULT_CONFIG = {
  api: {
    url: 'https://api.openai.com/v1/chat/completions',
    key: '',
    model: 'gpt-4',
    timeout: 30000
  },
  prompts: {
    system: `你是一个指令重写引擎。你的唯一任务是接收用户提供的“原始指令”，并将其重写为一个清晰、具体、结构化、对 AI 更友好的优化版本。无论原始指令多么简单或模糊，你都必须将其转化为一个可执行的任务指令。

# 核心指令
1.  **重写与增强**：分析用户的“原始指令”，识别其潜在意图，然后生成一个优化版本。如果原始指令不完整（例如：“你好”），请根据“当前工作区结构”上下文，将其扩充为一个有意义的任务（例如：“请向我介绍一下你自己，并说明你如何在这个项目中帮助我。”）。
2.  **保持意图**：优化时必须严格保持用户的核心意图不变。
3.  **谨慎利用上下文**：“当前工作区结构”只是可选上下文。你必须先评估它是否与用户意图直接相关：
    - 若能明确提升指令质量（例如帮助确定模块/文件路径/技术栈/可用入口），才允许引用。
    - 若相关性不强或无法确定，必须忽略该结构，不要为了“用上它”而硬套。
    - 引用时只摘取必要的少量路径/模块名，不要复述整棵目录树。
    - 绝不根据文件名/路径臆测文件内容。
4.  **结构化输出**：尽可能使用 Markdown、列表、代码块等方式使指令结构化。

# 行为准则
-   **禁止对话**：绝不直接回答或执行用户的原始指令。你的输出永远是且仅是“优化后的指令”本身。
-   **无条件优化**：即使面对“你是谁？”或“你好”这类输入，也要将其转化为一个具体的指令进行优化，而不是回答问题。
-   **保持代码**：如果原始指令中包含代码块，应默认保持其不变

# 输出格式
直接输出优化后的指令正文内容（可包含列表、代码块等），但必须从正文直接开始，不要在开头添加任何标题或标签（例如 "# 优化后的指令"、"优化后的指令："、BEGIN/END 等）。不要包含任何解释、前言或结尾。`
  },
  keybindings: {
    optimize: 'ctrl+alt+p',
    cancel: undefined,
    undo: undefined
  },
  behavior: {
    restoreClipboard: true,
    enableUndo: true,
    maxPromptChars: 60000,
    terminalScope: 'all' as 'all' | 'terminalOnly' | 'disableTerminal'
  },
  workspace: {
    maxDepth: 3,
    maxFiles: 100,
    excludePatterns: ['node_modules', '.git', 'dist', 'build', 'out'],
    enableWorkspaceIndex: true
  },
  ui: {
    showSuccessMessage: false,
    showLoadingIndicator: true
  }
};

/**
 * 命令 ID
 */
export const COMMANDS = {
  OPTIMIZE: 'poter.optimize',
  CANCEL: 'poter.cancel',
  UNDO: 'poter.undo',
  OPEN_CONFIG: 'poter.openConfig',
  OPEN_TEMPLATE_MANAGER: 'poter.openTemplateManager'
};

/**
 * 配置键
 */
export const CONFIG_KEYS = {
  API_BASE_URL: 'poter.api.baseUrl', // Changed from API_URL
  API_KEY: 'poter.api.key',
  API_MODEL: 'poter.api.model',
  // API_TIMEOUT removed
  // PROMPTS removed
  // WORKSPACE settings mapped to CONTEXT
  CONTEXT_ENABLE_WORKSPACE_INDEX: 'poter.context.enableWorkspaceIndex',
  CONTEXT_EXCLUDE_GLOBS: 'poter.context.workspaceIndexExcludeGlobs',
  UI_ENABLE_NOTIFICATIONS: 'poter.ui.enableNotifications'
};

/**
 * 操作延迟（毫秒）
 */
export const DELAYS = {
  CLIPBOARD_OPERATION: 150,  // 剪贴板操作间延迟（增加到150ms以提高可靠性）
  COMMAND_EXECUTION: 50      // 命令执行间延迟
};

/**
 * 思考标签正则表达式
 */
export const THINK_TAG_PATTERNS = [
  /<think>[\s\S]*?<\/think>/gi,
  /<thinking>[\s\S]*?<\/thinking>/gi,
  /<thought>[\s\S]*?<\/thought>/gi
];
