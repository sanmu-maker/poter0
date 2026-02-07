import axios from 'axios';
import {
  APIConfiguration,
  ChatCompletionRequest,
  ConnectionTestResult
} from '../types';
import { NetworkError, APIError } from './errors';
import { logger } from './logger';

/**
 * AI 客户端接口
 */
export interface IAIClient {
  /**
   * 发送优化请求
   * @param prompts 提示词对象 { system, user }
   * @returns AI 模型的响应
   */
  sendRequest(prompts: { system: string; user: string }): Promise<string>;

  /**
   * 测试 API 连接
   * @returns 连接测试结果
   */
  testConnection(): Promise<ConnectionTestResult>;
}

/**
 * AI 客户端实现
 */
export class AIClient implements IAIClient {
  private axiosInstance: any;
  private config: APIConfiguration;

  /**
   * 构造函数
   * @param config API 配置
   */
  constructor(config: APIConfiguration) {
    this.config = config;

    // 创建 axios 实例
    this.axiosInstance = axios.create({
      timeout: config.timeout,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.key}`
      }
    });
  }

  /**
   * 构建完整的 API URL
   * 如果 URL 不包含 /chat/completions，自动添加
   */
  private buildApiUrl(): string {
    let url = this.config.url.trim();

    // 移除末尾的斜杠
    if (url.endsWith('/')) {
      url = url.slice(0, -1);
    }

    // 如果 URL 不包含 /chat/completions，自动添加
    if (!url.includes('/chat/completions')) {
      url = `${url}/chat/completions`;
    }

    return url;
  }

  /**
   * 发送优化请求
   * @param prompts 提示词对象 { system, user }
   * @returns AI 模型的响应
   */
  public async sendRequest(prompts: { system: string; user: string }): Promise<string> {
    const apiUrl = this.buildApiUrl();
    logger.info(`发送 AI 请求: ${apiUrl}, 模型: ${this.config.model}`);

    try {
      // 构建 OpenAI 兼容的请求格式 (Strict System/User Role Separation)
      const request: ChatCompletionRequest = {
        model: this.config.model,
        messages: [
          {
            role: 'system',
            content: prompts.system
          },
          {
            role: 'user',
            content: prompts.user
          }
        ]
      };

      // 发送 HTTP POST 请求到完整 URL
      const response = await this.axiosInstance.post(apiUrl, request);

      // 提取响应内容
      if (response.data.choices && response.data.choices.length > 0) {
        const message = response.data.choices[0].message;
        logger.info('AI 请求成功');
        return message.content;
      } else {
        throw new APIError('API 响应格式无效：没有返回任何选择', response.status);
      }
    } catch (error) {
      logger.error('AI 请求失败', error instanceof Error ? error : new Error(String(error)));

      // 处理不同类型的错误
      if (error && typeof error === 'object' && 'isAxiosError' in error) {
        const axiosError = error as any;

        // 超时错误
        if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
          throw new NetworkError('请求超时，请检查网络连接或增加超时时间');
        }

        // 网络连接错误
        if (axiosError.code === 'ENOTFOUND' || axiosError.code === 'ECONNREFUSED') {
          throw new NetworkError('无法连接到 API 服务器，请检查 URL 和网络连接');
        }

        // HTTP 错误响应
        if (axiosError.response) {
          const status = axiosError.response.status;
          const data = axiosError.response.data as any;
          const apiMessage = data?.error?.message || data?.message || '未知错误';

          switch (status) {
            case 401:
              throw new APIError('认证失败，请检查 API Key 是否正确', status, apiMessage);
            case 429:
              throw new APIError('请求频率超限，请稍后再试', status, apiMessage);
            case 400:
              throw new APIError('请求格式无效', status, apiMessage);
            case 500:
            case 502:
            case 503:
              throw new APIError('API 服务器错误，请稍后再试', status, apiMessage);
            default:
              throw new APIError(`API 请求失败 (状态码: ${status})`, status, apiMessage);
          }
        }

        // 其他 axios 错误
        throw new NetworkError(`网络请求失败: ${axiosError.message}`);
      }

      // 非 axios 错误
      throw error;
    }
  }

  /**
   * 测试 API 连接
   * @returns 连接测试结果
   */
  public async testConnection(): Promise<ConnectionTestResult> {
    const startTime = Date.now();
    const apiUrl = this.buildApiUrl();
    logger.info(`测试 API 连接: ${apiUrl}, 模型: ${this.config.model}`);

    try {
      // 发送一个简单的测试请求
      const testPrompt = '测试连接';
      const request: ChatCompletionRequest = {
        model: this.config.model,
        messages: [
          {
            role: 'user',
            content: testPrompt
          }
        ],
        max_tokens: 10 // 限制响应长度以节省配额
      };

      const response = await this.axiosInstance.post(apiUrl, request);
      const latency = Date.now() - startTime;

      logger.info(`API 连接测试成功, 延迟: ${latency}ms`);

      // 检查响应格式
      if (response.data.choices && response.data.choices.length > 0) {
        return {
          success: true,
          message: '连接成功',
          latency
        };
      } else {
        logger.warn('API 连接测试响应格式无效');
        return {
          success: false,
          message: 'API 响应格式无效',
          latency
        };
      }
    } catch (error) {
      const latency = Date.now() - startTime;
      logger.error('API 连接测试失败', error instanceof Error ? error : new Error(String(error)));

      if (error && typeof error === 'object' && 'isAxiosError' in error) {
        const axiosError = error as any;

        // 超时错误
        if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
          return {
            success: false,
            message: '连接超时',
            latency
          };
        }

        // 网络连接错误
        if (axiosError.code === 'ENOTFOUND' || axiosError.code === 'ECONNREFUSED') {
          return {
            success: false,
            message: '无法连接到服务器',
            latency
          };
        }

        // HTTP 错误响应
        if (axiosError.response) {
          const status = axiosError.response.status;
          const data = axiosError.response.data as any;
          const apiMessage = data?.error?.message || data?.message || '';

          switch (status) {
            case 401:
              return {
                success: false,
                message: `认证失败: ${apiMessage}`,
                latency
              };
            case 429:
              return {
                success: false,
                message: `请求频率超限: ${apiMessage}`,
                latency
              };
            case 400:
              return {
                success: false,
                message: `请求格式无效: ${apiMessage}`,
                latency
              };
            case 500:
            case 502:
            case 503:
              return {
                success: false,
                message: `服务器错误 (${status}): ${apiMessage}`,
                latency
              };
            default:
              return {
                success: false,
                message: `连接失败 (状态码: ${status}): ${apiMessage}`,
                latency
              };
          }
        }

        return {
          success: false,
          message: `网络错误: ${axiosError.message}`,
          latency
        };
      }

      return {
        success: false,
        message: `未知错误: ${error instanceof Error ? error.message : String(error)}`,
        latency
      };
    }
  }
}
