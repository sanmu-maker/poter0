/**
 * Poter 提示词优化器 - 响应解析器
 * 
 * 负责解析 AI API 响应，移除思考标签并提取优化后的提示词正文
 */

import { ParsingError } from './errors';

/**
 * 响应解析器接口
 */
export interface IResponseParser {
  /**
   * 解析 AI 响应，移除思考标签
   * @param response AI 模型的原始响应
   * @returns 优化后的提示词正文
   */
  parseResponse(response: string): string;
}

/**
 * 响应解析器实现
 */
export class ResponseParser implements IResponseParser {
  // 思考标签的正则表达式模式
  // 支持 <think>、<thinking>、<thought> 及其变体
  // 使用 dotall 标志 (s) 以匹配包括换行符在内的所有字符
  private readonly thinkTagPatterns: RegExp[] = [
    /<think>[\s\S]*?<\/think>/gi,
    /<thinking>[\s\S]*?<\/thinking>/gi,
    /<thought>[\s\S]*?<\/thought>/gi,
  ];

  /**
   * 解析 AI 响应，移除思考标签
   * @param response AI 模型的原始响应
   * @returns 优化后的提示词正文
   * @throws ParsingError 当响应为空或解析后内容为空时
   */
  parseResponse(response: string): string {
    // 处理空响应
    if (!response || response.trim().length === 0) {
      throw new ParsingError('响应内容为空', response);
    }

    // 移除所有思考标签及其内容
    let parsedContent = response;
    for (const pattern of this.thinkTagPatterns) {
      parsedContent = parsedContent.replace(pattern, '');
    }

    // 清理多余的空白字符
    parsedContent = this.cleanWhitespace(parsedContent);

    // 验证解析后的内容不为空
    if (parsedContent.trim().length === 0) {
      throw new ParsingError('解析后的内容为空', response);
    }

    return parsedContent;
  }

  /**
   * 清理多余的空白字符
   * @param text 待清理的文本
   * @returns 清理后的文本
   */
  private cleanWhitespace(text: string): string {
    // 移除开头和结尾的空白字符
    let cleaned = text.trim();

    // 将多个连续的空行替换为最多两个换行符
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

    return cleaned;
  }
}

