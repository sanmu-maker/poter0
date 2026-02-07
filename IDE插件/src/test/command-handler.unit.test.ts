/**
 * Poter 提示词优化器 - CommandHandler 单元测试
 */

import * as assert from 'assert';
import { CommandHandler } from '../commands/command-handler';
import { OptimizationState } from '../types';
import {
  IFocusDetector,
  IClipboardManager,
  IPromptBuilder,
  IAIClient,
  IResponseParser,
  IErrorHandler
} from '../utils';

// ==================== Mock 实现 ====================

/**
 * Mock 焦点检测器
 */
class MockFocusDetector implements IFocusDetector {
  constructor(private inEditor: boolean = false) { }

  isInEditor(): boolean {
    return this.inEditor;
  }

  setInEditor(value: boolean): void {
    this.inEditor = value;
  }
}

/**
 * Mock 剪贴板管理器
 */
class MockClipboardManager implements IClipboardManager {
  private clipboardContent: string = '';
  private originalContent: string | null = null;

  async selectAll(): Promise<void> {
    // 模拟全选操作
  }

  async copy(): Promise<void> {
    // 模拟复制操作
  }

  async readClipboard(): Promise<string> {
    return this.clipboardContent;
  }

  async writeClipboard(text: string): Promise<void> {
    this.clipboardContent = text;
  }

  async paste(): Promise<void> {
    // 模拟粘贴操作
  }

  saveOriginalContent(content: string): void {
    this.originalContent = content;
  }

  getOriginalContent(): string | null {
    return this.originalContent;
  }

  async saveClipboardForRestore(): Promise<void> {
    // 模拟保存剪贴板
  }

  async restoreClipboard(): Promise<void> {
    // 模拟恢复剪贴板
  }

  setClipboardContent(content: string): void {
    this.clipboardContent = content;
  }

  async withClipboardRestoration(action: () => Promise<void>): Promise<void> {
    await this.saveClipboardForRestore();
    try {
      await action();
    } finally {
      await this.restoreClipboard();
    }
  }
}

/**
 * Mock 提示词构建器
 */
/**
 * Mock 提示词构建器
 */
class MockPromptBuilder implements IPromptBuilder {
  async buildPrompt(originalPrompt: string): Promise<{ system: string; user: string }> {
    return {
      system: '[SYSTEM]',
      user: `[WORKSPACE]\n${originalPrompt}`
    };
  }
}

/**
 * Mock AI 客户端
 */
class MockAIClient implements IAIClient {
  private shouldFail: boolean = false;

  async sendRequest(prompts: { system: string; user: string }): Promise<string> {
    if (this.shouldFail) {
      throw new Error('API request failed');
    }
    return `<think>思考过程</think>优化后的提示词: ${prompts.user}`;
  }

  async testConnection(): Promise<any> {
    return { success: true, message: 'Connected' };
  }

  setShouldFail(value: boolean): void {
    this.shouldFail = value;
  }
}

/**
 * Mock 响应解析器
 */
class MockResponseParser implements IResponseParser {
  parseResponse(response: string): string {
    // 简单移除思考标签
    return response.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  }
}

/**
 * Mock 错误处理器
 */
class MockErrorHandler implements IErrorHandler {
  private lastError: Error | null = null;

  handleError(error: Error): void {
    this.lastError = error;
  }

  getLastError(): Error | null {
    return this.lastError;
  }
}

// ==================== 单元测试 ====================

suite('CommandHandler 单元测试', function () {

  // 增加测试超时时间到 20 秒
  this.timeout(20000);

  /**
   * 测试流程状态转换
   * Requirements: 1.3
   */
  test('应该正确管理流程状态转换', async () => {
    const focusDetector = new MockFocusDetector(false);
    const clipboardManager = new MockClipboardManager();
    const promptBuilder = new MockPromptBuilder();
    const aiClient = new MockAIClient();
    const responseParser = new MockResponseParser();
    const errorHandler = new MockErrorHandler();

    clipboardManager.setClipboardContent('测试内容');

    const handler = new CommandHandler(
      focusDetector,
      clipboardManager,
      promptBuilder,
      aiClient,
      responseParser,
      errorHandler
    );

    // 初始状态应该是空闲
    let context = handler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);

    // 执行优化
    const promise = handler.executeOptimization();

    // 等待流程开始
    await new Promise(resolve => setTimeout(resolve, 50));

    // 状态应该不再是空闲
    context = handler.getContext();
    assert.notStrictEqual(context.state, OptimizationState.IDLE);

    // 等待完成
    await promise;
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 最终应该恢复到空闲状态
    context = handler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);
  });

  /**
   * 测试重复触发的阻止
   * Requirements: 1.3
   */
  test('应该阻止重复触发优化流程', async () => {
    const focusDetector = new MockFocusDetector(false);
    const clipboardManager = new MockClipboardManager();
    const promptBuilder = new MockPromptBuilder();
    const aiClient = new MockAIClient();
    const responseParser = new MockResponseParser();
    const errorHandler = new MockErrorHandler();

    clipboardManager.setClipboardContent('测试内容');

    const handler = new CommandHandler(
      focusDetector,
      clipboardManager,
      promptBuilder,
      aiClient,
      responseParser,
      errorHandler
    );

    // 启动第一个优化流程
    const firstPromise = handler.executeOptimization();

    // 等待流程开始
    await new Promise(resolve => setTimeout(resolve, 50));

    // 尝试启动第二个优化流程（应该取消第一个）
    await handler.executeOptimization();

    // 等待取消完成
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 验证状态恢复到空闲
    const context = handler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);

    // 清理
    try {
      await firstPromise;
    } catch (error) {
      // 忽略错误
    }
  });

  /**
   * 测试取消功能
   */
  test('应该能够取消正在进行的优化流程', async () => {
    const focusDetector = new MockFocusDetector(false);
    const clipboardManager = new MockClipboardManager();
    const promptBuilder = new MockPromptBuilder();
    const aiClient = new MockAIClient();
    const responseParser = new MockResponseParser();
    const errorHandler = new MockErrorHandler();

    clipboardManager.setClipboardContent('测试内容');

    const handler = new CommandHandler(
      focusDetector,
      clipboardManager,
      promptBuilder,
      aiClient,
      responseParser,
      errorHandler
    );

    // 启动优化流程
    const promise = handler.executeOptimization();

    // 等待流程开始
    await new Promise(resolve => setTimeout(resolve, 50));

    // 取消流程
    handler.cancelOptimization();

    // 等待取消完成
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 验证状态恢复到空闲
    const context = handler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);

    // 清理
    try {
      await promise;
    } catch (error) {
      // 忽略错误
    }
  });

  /**
   * 测试撤销功能
   */
  test('应该能够撤销优化操作', async () => {
    const focusDetector = new MockFocusDetector(false);
    const clipboardManager = new MockClipboardManager();
    const promptBuilder = new MockPromptBuilder();
    const aiClient = new MockAIClient();
    const responseParser = new MockResponseParser();
    const errorHandler = new MockErrorHandler();

    const originalContent = '原始内容';
    clipboardManager.setClipboardContent(originalContent);

    const handler = new CommandHandler(
      focusDetector,
      clipboardManager,
      promptBuilder,
      aiClient,
      responseParser,
      errorHandler
    );

    // 执行优化
    await handler.executeOptimization();

    // 等待完成
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 验证原始内容已保存
    assert.strictEqual(
      clipboardManager.getOriginalContent(),
      originalContent
    );

    // 执行撤销
    await handler.undoOptimization();

    // 验证内容已恢复
    const restoredContent = await clipboardManager.readClipboard();
    assert.strictEqual(restoredContent, originalContent);
  });

  /**
   * 测试焦点检测
   */
  test('应该在焦点在编辑器中时不执行优化', async () => {
    const focusDetector = new MockFocusDetector(true); // 焦点在编辑器中
    const clipboardManager = new MockClipboardManager();
    const promptBuilder = new MockPromptBuilder();
    const aiClient = new MockAIClient();
    const responseParser = new MockResponseParser();
    const errorHandler = new MockErrorHandler();

    clipboardManager.setClipboardContent('测试内容');

    const handler = new CommandHandler(
      focusDetector,
      clipboardManager,
      promptBuilder,
      aiClient,
      responseParser,
      errorHandler
    );

    // 尝试执行优化
    await handler.executeOptimization();

    // 等待可能的执行
    await new Promise(resolve => setTimeout(resolve, 100));

    // 验证状态保持空闲
    const context = handler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);
    assert.strictEqual(context.originalContent, null);
  });

  /**
   * 测试错误处理
   */
  test('应该正确处理 API 错误', async () => {
    const focusDetector = new MockFocusDetector(false);
    const clipboardManager = new MockClipboardManager();
    const promptBuilder = new MockPromptBuilder();
    const aiClient = new MockAIClient();
    const responseParser = new MockResponseParser();
    const errorHandler = new MockErrorHandler();

    clipboardManager.setClipboardContent('测试内容');
    aiClient.setShouldFail(true); // 设置 API 失败

    const handler = new CommandHandler(
      focusDetector,
      clipboardManager,
      promptBuilder,
      aiClient,
      responseParser,
      errorHandler
    );

    // 执行优化（应该失败）
    await handler.executeOptimization();

    // 等待错误处理
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 验证错误被处理
    assert.notStrictEqual(errorHandler.getLastError(), null);

    // 验证状态恢复到空闲
    const context = handler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);
  });
});
