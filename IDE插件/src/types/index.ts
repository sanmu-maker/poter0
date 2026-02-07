/**
 * Poter 提示词优化器 - 类型定义
 */

/**
 * API 配置
 */
export interface APIConfiguration {
  url: string;           // API 端点 URL
  key: string;           // API 密钥
  model: string;         // 模型名称
  timeout: number;       // 请求超时时间（毫秒）
}

/**
 * 快捷键配置
 */
export interface KeybindingConfiguration {
  optimize: string;      // 开始优化快捷键
  cancel?: string;       // 停止优化快捷键
  undo?: string;         // 撤销优化快捷键
}

/**
 * 工作区配置
 */
export interface WorkspaceConfiguration {
  maxDepth: number;      // 目录遍历最大深度
  maxFiles: number;      // 最大文件数量
  excludePatterns: string[];  // 排除模式
  enableWorkspaceIndex: boolean; // 是否启用工作区索引
}

/**
 * UI 配置
 */
export interface UIConfiguration {
  showSuccessMessage: boolean;  // 是否显示成功提示
  showLoadingIndicator: boolean; // 是否显示加载指示器
}

/**
 * 行为配置
 */
export interface BehaviorConfiguration {
  restoreClipboard: boolean;       // 是否恢复剪贴板
  enableUndo: boolean;             // 是否启用撤销
  maxPromptChars: number;          // 提示词最大字符限制
  terminalScope: 'all' | 'terminalOnly' | 'disableTerminal'; // 终端作用域
}

/**
 * 扩展配置数据模型
 */
export interface PoterConfiguration {
  api: APIConfiguration;
  prompts: {
    system: string;        // 系统内置提示词
  };
  keybindings: KeybindingConfiguration;
  behavior: BehaviorConfiguration;
  workspace: WorkspaceConfiguration;
  ui: UIConfiguration;
}

/**
 * 优化流程状态
 */
export enum OptimizationState {
  IDLE = 'idle',                    // 空闲
  SELECTING = 'selecting',          // 正在全选
  COPYING = 'copying',              // 正在复制
  BUILDING_PROMPT = 'building',     // 正在构建提示词
  CALLING_API = 'calling',          // 正在调用 API
  PARSING_RESPONSE = 'parsing',     // 正在解析响应
  PASTING = 'pasting',              // 正在粘贴
  COMPLETED = 'completed',          // 已完成
  CANCELLED = 'cancelled',          // 已取消
  ERROR = 'error'                   // 错误
}

/**
 * 优化上下文
 */
export interface OptimizationContext {
  state: OptimizationState;
  originalContent: string | null;
  optimizedContent: string | null;
  startTime: number;
  endTime: number | null;
  error: Error | null;
}

/**
 * OpenAI 兼容的 API 请求
 */
export interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

/**
 * 聊天消息
 */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * OpenAI 兼容的 API 响应
 */
export interface ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: ChatChoice[];
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * 聊天选择
 */
export interface ChatChoice {
  index: number;
  message: ChatMessage;
  finish_reason: string;
}

/**
 * 工作区目录结构
 */
export interface WorkspaceStructure {
  root: string;
  tree: DirectoryNode;
}

/**
 * 目录节点
 */
export interface DirectoryNode {
  name: string;
  type: 'file' | 'directory';
  path: string;
  children?: DirectoryNode[];
}

/**
 * 连接测试结果
 */
export interface ConnectionTestResult {
  success: boolean;
  message: string;
  latency?: number;
}

/**
 * 配置验证结果
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * 错误上下文
 */
export interface ErrorContext {
  operation: string;        // 发生错误的操作
  state: OptimizationState; // 当前流程状态
  timestamp: number;        // 错误发生时间
  additionalInfo?: any;     // 额外信息
}

/**
 * Webview 消息
 */
/**
 * 模板定义
 */
export interface Template {
  id: string;                // 模板唯一标识
  name: string;              // 模板名称
  description: string;       // 模板描述
  systemPrompt: string;      // 系统提示词内容
  isBuiltin: boolean;        // 是否为内置模板
}

/**
 * 模板覆盖配置 (用于内置模板)
 */
export type BuiltinOverrides = Record<string, Partial<Template>>;

/**
 * 模板存储键
 */
export const STORAGE_KEYS = {
  CUSTOM_TEMPLATES: 'poter.customTemplates',      // 自定义模板列表
  BUILTIN_OVERRIDES: 'poter.builtinOverrides',    // 内置模板覆盖
  SELECTED_TEMPLATE_ID: 'poter.selectedTemplateId' // 当前选中的模板 ID
};

/**
 * API 密钥存储键
 */
export const SECRET_KEYS = {
  API_KEY: 'poter.apiKey'    // API 密钥
};
