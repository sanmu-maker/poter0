/**
 * Poter 提示词优化器 - 日志工具
 */

import * as vscode from 'vscode';

/**
 * 全局日志管理器
 */
class Logger {
  private static instance: Logger;
  private outputChannel: vscode.OutputChannel | null = null;

  private constructor() {}

  /**
   * 获取单例实例
   */
  public static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  /**
   * 设置输出通道
   */
  public setOutputChannel(channel: vscode.OutputChannel): void {
    this.outputChannel = channel;
  }

  /**
   * 记录信息日志
   */
  public info(message: string): void {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] [INFO] ${message}`;
    
    console.log(logMessage);
    if (this.outputChannel) {
      this.outputChannel.appendLine(logMessage);
    }
  }

  /**
   * 记录警告日志
   */
  public warn(message: string): void {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] [WARN] ${message}`;
    
    console.warn(logMessage);
    if (this.outputChannel) {
      this.outputChannel.appendLine(logMessage);
    }
  }

  /**
   * 记录错误日志
   */
  public error(message: string, error?: Error): void {
    const timestamp = new Date().toLocaleTimeString();
    let logMessage = `[${timestamp}] [ERROR] ${message}`;
    
    if (error) {
      logMessage += `\n  错误详情: ${error.message}`;
      if (error.stack) {
        logMessage += `\n  堆栈: ${error.stack}`;
      }
    }
    
    console.error(logMessage);
    if (this.outputChannel) {
      this.outputChannel.appendLine(logMessage);
    }
  }

  /**
   * 记录调试日志
   */
  public debug(message: string): void {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] [DEBUG] ${message}`;
    
    console.log(logMessage);
    if (this.outputChannel) {
      this.outputChannel.appendLine(logMessage);
    }
  }

  /**
   * 添加分隔线
   */
  public separator(): void {
    const line = '-'.repeat(50);
    if (this.outputChannel) {
      this.outputChannel.appendLine(line);
    }
  }
}

// 导出单例实例
export const logger = Logger.getInstance();
