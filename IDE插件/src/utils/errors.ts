/**
 * Poter 提示词优化器 - 自定义错误类
 */

/**
 * 配置错误
 */
export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

/**
 * 网络错误
 */
export class NetworkError extends Error {
  public statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'NetworkError';
    this.statusCode = statusCode;
  }
}

/**
 * API 错误
 */
export class APIError extends Error {
  public statusCode: number;
  public apiMessage?: string;

  constructor(message: string, statusCode: number, apiMessage?: string) {
    super(message);
    this.name = 'APIError';
    this.statusCode = statusCode;
    this.apiMessage = apiMessage;
  }
}

/**
 * 剪贴板错误
 */
export class ClipboardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClipboardError';
  }
}

/**
 * 解析错误
 */
export class ParsingError extends Error {
  public rawContent?: string;

  constructor(message: string, rawContent?: string) {
    super(message);
    this.name = 'ParsingError';
    this.rawContent = rawContent;
  }
}
