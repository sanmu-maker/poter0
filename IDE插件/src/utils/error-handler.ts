/**
 * Poter 提示词优化器 - 错误处理器
 */

import * as vscode from 'vscode';
import { OptimizationState, ErrorContext } from '../types';
import {
  ConfigurationError,
  NetworkError,
  APIError,
  ClipboardError,
  ParsingError
} from './errors';

/**
 * 错误处理器接口
 */
export interface IErrorHandler {
  /**
   * 处理错误
   * @param error 错误对象
   * @param context 错误上下文
   */
  handleError(error: Error, context: ErrorContext): void;
}

/**
 * 错误处理器实现
 */
export class ErrorHandler implements IErrorHandler {
  private outputChannel: vscode.OutputChannel;
  private lastLogMessage: string = ''; // 用于测试验证

  constructor() {
    this.outputChannel = vscode.window.createOutputChannel('Poter');
  }

  /**
   * 处理错误
   * @param error 错误对象
   * @param context 错误上下文
   */
  handleError(error: Error, context: ErrorContext): void {
    // 1. 记录错误日志
    this.logError(error, context);

    // 2. 根据错误类型显示用户友好的提示
    const userMessage = this.getUserMessage(error);
    vscode.window.showErrorMessage(userMessage);

    // 3. 清理状态
    this.cleanupState(context.state);

    // 4. 更新 UI 状态
    this.updateUIState(OptimizationState.ERROR);
  }

  /**
   * 获取用户友好的错误消息
   * @param error 错误对象
   * @returns 用户友好的错误消息
   */
  private getUserMessage(error: Error): string {
    if (error instanceof ConfigurationError) {
      return `配置错误：${error.message}。请点击状态栏的 Poter 按钮打开配置面板。`;
    } else if (error instanceof NetworkError) {
      return `网络错误：${error.message}。请检查网络连接和 API 配置。`;
    } else if (error instanceof APIError) {
      return `API 错误：${error.message}。请检查 API 密钥和配额。`;
    } else if (error instanceof ClipboardError) {
      return `剪贴板错误：${error.message}。请检查系统权限。`;
    } else if (error instanceof ParsingError) {
      return `解析错误：${error.message}。请联系开发者报告此问题。`;
    } else {
      return `发生未知错误：${error.message}。请查看输出面板获取详细信息。`;
    }
  }

  /**
   * 记录错误日志
   * @param error 错误对象
   * @param context 错误上下文
   */
  private logError(error: Error, context: ErrorContext): void {
    const logMessage = `
[${new Date(context.timestamp).toISOString()}] Error in ${context.operation}
State: ${context.state}
Error: ${error.name}: ${error.message}
Stack: ${error.stack || 'No stack trace available'}
Additional Info: ${JSON.stringify(context.additionalInfo, null, 2)}
    `;

    // 保存最后的日志消息用于测试
    this.lastLogMessage = logMessage;

    // 输出到控制台
    console.error(logMessage);

    // 输出到 VSCode 输出面板
    this.outputChannel.appendLine(logMessage);
  }

  /**
   * 获取最后的日志消息（用于测试）
   */
  getLastLogMessage(): string {
    return this.lastLogMessage;
  }

  /**
   * 清理状态
   * @param state 当前状态
   */
  private cleanupState(_state: OptimizationState): void {
    // 清理临时数据、取消未完成的请求等
    // 这里可以根据具体需求实现清理逻辑
    // 例如：取消正在进行的 API 请求、清除临时文件等
  }

  /**
   * 更新 UI 状态
   * @param state 新状态
   */
  private updateUIState(_state: OptimizationState): void {
    // 更新状态栏按钮状态
    // 这里可以通过事件或回调通知 UI 组件更新状态
    // 具体实现将在 StatusBar 模块中完成
  }

  /**
   * 释放资源
   */
  dispose(): void {
    this.outputChannel.dispose();
  }
}
