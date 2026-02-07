/**
 * Poter 提示词优化器 - ErrorHandler 单元测试
 * Requirements: 11.1, 11.2, 11.3, 11.5
 */

import * as assert from 'assert';
import * as vscode from 'vscode';
import { ErrorHandler } from '../utils/error-handler';
import { OptimizationState, ErrorContext } from '../types';
import {
  ConfigurationError,
  NetworkError,
  APIError,
  ClipboardError,
  ParsingError
} from '../utils/errors';

suite('ErrorHandler Unit Tests', () => {
  let errorHandler: ErrorHandler;

  setup(() => {
    errorHandler = new ErrorHandler();
  });

  teardown(() => {
    errorHandler.dispose();
  });

  /**
   * 测试 ConfigurationError 的消息生成
   */
  test('应该为 ConfigurationError 生成正确的用户消息', () => {
    const error = new ConfigurationError('API Key 未配置');
    const context: ErrorContext = {
      operation: 'validateConfig',
      state: OptimizationState.IDLE,
      timestamp: Date.now()
    };

    let shownMessage = '';
    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = (message: string) => {
      shownMessage = message;
      return Promise.resolve(undefined);
    };

    try {
      errorHandler.handleError(error, context);

      assert.strictEqual(
        shownMessage.includes('配置错误'),
        true,
        '消息应该包含"配置错误"'
      );
      assert.strictEqual(
        shownMessage.includes('API Key 未配置'),
        true,
        '消息应该包含原始错误消息'
      );
      assert.strictEqual(
        shownMessage.includes('配置面板'),
        true,
        '消息应该引导用户打开配置面板'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });

  /**
   * 测试 NetworkError 的消息生成
   */
  test('应该为 NetworkError 生成正确的用户消息', () => {
    const error = new NetworkError('连接超时', 408);
    const context: ErrorContext = {
      operation: 'sendRequest',
      state: OptimizationState.CALLING_API,
      timestamp: Date.now()
    };

    let shownMessage = '';
    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = (message: string) => {
      shownMessage = message;
      return Promise.resolve(undefined);
    };

    try {
      errorHandler.handleError(error, context);

      assert.strictEqual(
        shownMessage.includes('网络错误'),
        true,
        '消息应该包含"网络错误"'
      );
      assert.strictEqual(
        shownMessage.includes('连接超时'),
        true,
        '消息应该包含原始错误消息'
      );
      assert.strictEqual(
        shownMessage.includes('网络连接') || shownMessage.includes('API 配置'),
        true,
        '消息应该建议检查网络连接和 API 配置'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });

  /**
   * 测试 APIError 的消息生成
   */
  test('应该为 APIError 生成正确的用户消息', () => {
    const error = new APIError('认证失败', 401, 'Invalid API key');
    const context: ErrorContext = {
      operation: 'sendRequest',
      state: OptimizationState.CALLING_API,
      timestamp: Date.now()
    };

    let shownMessage = '';
    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = (message: string) => {
      shownMessage = message;
      return Promise.resolve(undefined);
    };

    try {
      errorHandler.handleError(error, context);

      assert.strictEqual(
        shownMessage.includes('API 错误'),
        true,
        '消息应该包含"API 错误"'
      );
      assert.strictEqual(
        shownMessage.includes('认证失败'),
        true,
        '消息应该包含原始错误消息'
      );
      assert.strictEqual(
        shownMessage.includes('API 密钥') || shownMessage.includes('配额'),
        true,
        '消息应该建议检查 API 密钥和配额'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });

  /**
   * 测试 ClipboardError 的消息生成
   */
  test('应该为 ClipboardError 生成正确的用户消息', () => {
    const error = new ClipboardError('剪贴板访问被拒绝');
    const context: ErrorContext = {
      operation: 'readClipboard',
      state: OptimizationState.COPYING,
      timestamp: Date.now()
    };

    let shownMessage = '';
    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = (message: string) => {
      shownMessage = message;
      return Promise.resolve(undefined);
    };

    try {
      errorHandler.handleError(error, context);

      assert.strictEqual(
        shownMessage.includes('剪贴板错误'),
        true,
        '消息应该包含"剪贴板错误"'
      );
      assert.strictEqual(
        shownMessage.includes('剪贴板访问被拒绝'),
        true,
        '消息应该包含原始错误消息'
      );
      assert.strictEqual(
        shownMessage.includes('系统权限'),
        true,
        '消息应该建议检查系统权限'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });

  /**
   * 测试 ParsingError 的消息生成
   */
  test('应该为 ParsingError 生成正确的用户消息', () => {
    const error = new ParsingError('无法解析响应', '{"invalid": json}');
    const context: ErrorContext = {
      operation: 'parseResponse',
      state: OptimizationState.PARSING_RESPONSE,
      timestamp: Date.now()
    };

    let shownMessage = '';
    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = (message: string) => {
      shownMessage = message;
      return Promise.resolve(undefined);
    };

    try {
      errorHandler.handleError(error, context);

      assert.strictEqual(
        shownMessage.includes('解析错误'),
        true,
        '消息应该包含"解析错误"'
      );
      assert.strictEqual(
        shownMessage.includes('无法解析响应'),
        true,
        '消息应该包含原始错误消息'
      );
      assert.strictEqual(
        shownMessage.includes('开发者') || shownMessage.includes('报告'),
        true,
        '消息应该建议联系开发者'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });

  /**
   * 测试未知错误的消息生成
   */
  test('应该为未知错误生成通用错误消息', () => {
    const error = new Error('未预期的错误');
    const context: ErrorContext = {
      operation: 'unknownOperation',
      state: OptimizationState.ERROR,
      timestamp: Date.now()
    };

    let shownMessage = '';
    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = (message: string) => {
      shownMessage = message;
      return Promise.resolve(undefined);
    };

    try {
      errorHandler.handleError(error, context);

      assert.strictEqual(
        shownMessage.includes('未知错误'),
        true,
        '消息应该包含"未知错误"'
      );
      assert.strictEqual(
        shownMessage.includes('未预期的错误'),
        true,
        '消息应该包含原始错误消息'
      );
      assert.strictEqual(
        shownMessage.includes('输出面板'),
        true,
        '消息应该引导用户查看输出面板'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });

  /**
   * 测试错误日志记录
   */
  test('应该记录完整的错误日志', () => {
    const error = new APIError('API 调用失败', 500);
    const context: ErrorContext = {
      operation: 'sendRequest',
      state: OptimizationState.CALLING_API,
      timestamp: Date.now(),
      additionalInfo: { url: 'https://api.example.com', method: 'POST' }
    };

    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = () => Promise.resolve(undefined);

    try {
      errorHandler.handleError(error, context);

      const logContent = errorHandler.getLastLogMessage();

      // 验证日志包含所有关键信息
      assert.strictEqual(
        logContent.includes('sendRequest'),
        true,
        '日志应该包含操作名称'
      );
      assert.strictEqual(
        logContent.includes(OptimizationState.CALLING_API),
        true,
        '日志应该包含状态信息'
      );
      assert.strictEqual(
        logContent.includes('APIError'),
        true,
        '日志应该包含错误类型'
      );
      assert.strictEqual(
        logContent.includes('API 调用失败'),
        true,
        '日志应该包含错误消息'
      );
      assert.strictEqual(
        logContent.includes('https://api.example.com'),
        true,
        '日志应该包含额外信息'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });

  /**
   * 测试错误日志包含时间戳
   */
  test('错误日志应该包含 ISO 格式的时间戳', () => {
    const error = new Error('测试错误');
    const timestamp = Date.now();
    const context: ErrorContext = {
      operation: 'testOperation',
      state: OptimizationState.ERROR,
      timestamp: timestamp
    };

    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = () => Promise.resolve(undefined);

    try {
      errorHandler.handleError(error, context);

      const logContent = errorHandler.getLastLogMessage();
      const expectedTimestamp = new Date(timestamp).toISOString();
      
      assert.strictEqual(
        logContent.includes(expectedTimestamp),
        true,
        '日志应该包含 ISO 格式的时间戳'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });

  /**
   * 测试处理没有堆栈跟踪的错误
   */
  test('应该处理没有堆栈跟踪的错误', () => {
    const error = new Error('无堆栈错误');
    delete error.stack; // 删除堆栈跟踪

    const context: ErrorContext = {
      operation: 'testOperation',
      state: OptimizationState.ERROR,
      timestamp: Date.now()
    };

    const originalShowErrorMessage = vscode.window.showErrorMessage;
    (vscode.window as any).showErrorMessage = () => Promise.resolve(undefined);

    try {
      errorHandler.handleError(error, context);

      const logContent = errorHandler.getLastLogMessage();
      
      assert.strictEqual(
        logContent.includes('No stack trace available'),
        true,
        '日志应该包含"No stack trace available"'
      );
    } finally {
      (vscode.window as any).showErrorMessage = originalShowErrorMessage;
    }
  });
});
