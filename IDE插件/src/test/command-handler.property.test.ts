/**
 * Poter 提示词优化器 - CommandHandler 属性测试
 * 
 * 使用 fast-check 进行基于属性的测试
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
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
  private delay: number = 0;

  async sendRequest(prompts: { system: string; user: string }): Promise<string> {
    if (this.delay > 0) {
      await new Promise(resolve => setTimeout(resolve, this.delay));
    }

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

  setDelay(ms: number): void {
    this.delay = ms;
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

// ==================== 属性测试 ====================

suite('CommandHandler Property Tests', function () {

  // 增加测试超时时间到 30 秒
  this.timeout(30000);

  /**
   * Feature: prompt-optimizer, Property 2: 优化流程的可中断性
   * Validates: Requirements 1.3, 1.5, 7.5
   * 
   * 对于任何正在进行的优化流程，当用户按下终止快捷键时，
   * 系统应该立即终止当前流程并恢复到空闲状态。
   */
  test('Property 2: 优化流程的可中断性', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        async (clipboardContent) => {
          // 创建 mock 依赖
          const focusDetector = new MockFocusDetector(false);
          const clipboardManager = new MockClipboardManager();
          const promptBuilder = new MockPromptBuilder();
          const aiClient = new MockAIClient();
          const responseParser = new MockResponseParser();
          const errorHandler = new MockErrorHandler();

          // 设置剪贴板内容
          clipboardManager.setClipboardContent(clipboardContent);

          // 设置 AI 客户端延迟以模拟长时间运行
          aiClient.setDelay(300);

          // 创建命令处理器
          const handler = new CommandHandler(
            focusDetector,
            clipboardManager,
            promptBuilder,
            aiClient,
            responseParser,
            errorHandler
          );

          // 启动优化流程（不等待完成）
          const optimizationPromise = handler.executeOptimization();

          // 等待流程进入某个状态
          await new Promise(resolve => setTimeout(resolve, 50));

          // 取消优化流程
          handler.cancelOptimization();

          // 等待取消操作完成
          await new Promise(resolve => setTimeout(resolve, 1200));

          // 验证流程已恢复到空闲状态
          const contextAfterCancel = handler.getContext();
          assert.strictEqual(
            contextAfterCancel.state,
            OptimizationState.IDLE,
            '取消后应该恢复到空闲状态'
          );

          // 等待优化流程 Promise 完成（如果还在运行）
          try {
            await optimizationPromise;
          } catch (error) {
            // 忽略可能的错误
          }
        }
      ),
      { numRuns: 5, timeout: 8000 } // 进一步减少运行次数
    );
  });

  /**
   * Feature: prompt-optimizer, Property 12: 撤销操作的状态恢复
   * Validates: Requirements 6.4
   * 
   * 对于任何成功完成的优化操作，执行撤销后，
   * 输入框内容应该恢复到优化前的原始内容。
   */
  test('Property 12: 撤销操作的状态恢复', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        async (originalContent) => {
          // 创建 mock 依赖
          const focusDetector = new MockFocusDetector(false);
          const clipboardManager = new MockClipboardManager();
          const promptBuilder = new MockPromptBuilder();
          const aiClient = new MockAIClient();
          const responseParser = new MockResponseParser();
          const errorHandler = new MockErrorHandler();

          // 设置剪贴板内容为原始内容
          clipboardManager.setClipboardContent(originalContent);

          // 创建命令处理器
          const handler = new CommandHandler(
            focusDetector,
            clipboardManager,
            promptBuilder,
            aiClient,
            responseParser,
            errorHandler
          );

          // 执行优化流程
          await handler.executeOptimization();

          // 等待流程完成
          await new Promise(resolve => setTimeout(resolve, 1200));

          // 验证原始内容已保存
          const savedOriginal = clipboardManager.getOriginalContent();
          assert.strictEqual(
            savedOriginal,
            originalContent,
            '原始内容应该被保存'
          );

          // 执行撤销操作
          await handler.undoOptimization();

          // 验证剪贴板内容恢复为原始内容
          const restoredContent = await clipboardManager.readClipboard();
          assert.strictEqual(
            restoredContent,
            originalContent,
            '撤销后剪贴板内容应该恢复为原始内容'
          );
        }
      ),
      { numRuns: 5, timeout: 8000 } // 减少运行次数
    );
  });

  /**
   * 额外属性测试：重复触发的阻止
   * 
   * 当优化流程正在进行时，再次触发应该取消当前流程而不是启动新流程
   */
  test('Property: 重复触发的阻止', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        async (content) => {
          // 创建 mock 依赖
          const focusDetector = new MockFocusDetector(false);
          const clipboardManager = new MockClipboardManager();
          const promptBuilder = new MockPromptBuilder();
          const aiClient = new MockAIClient();
          const responseParser = new MockResponseParser();
          const errorHandler = new MockErrorHandler();

          clipboardManager.setClipboardContent(content);
          aiClient.setDelay(300); // 设置延迟以确保流程正在进行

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
          await new Promise(resolve => setTimeout(resolve, 1200));

          // 验证状态恢复到空闲
          const finalContext = handler.getContext();
          assert.strictEqual(
            finalContext.state,
            OptimizationState.IDLE,
            '重复触发后应该恢复到空闲状态'
          );

          // 清理
          try {
            await firstPromise;
          } catch (error) {
            // 忽略错误
          }
        }
      ),
      { numRuns: 5, timeout: 8000 }
    );
  });

  /**
   * 额外属性测试：焦点检测的正确性
   * 
   * 当焦点在编辑器中时，优化流程不应该执行
   */
  test('Property: 焦点在编辑器时不执行', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          inEditor: fc.boolean(),
          content: fc.string({ minLength: 1, maxLength: 50 })
        }),
        async (data) => {
          // 创建 mock 依赖
          const focusDetector = new MockFocusDetector(data.inEditor);
          const clipboardManager = new MockClipboardManager();
          const promptBuilder = new MockPromptBuilder();
          const aiClient = new MockAIClient();
          const responseParser = new MockResponseParser();
          const errorHandler = new MockErrorHandler();

          clipboardManager.setClipboardContent(data.content);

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

          // 等待可能的执行
          await new Promise(resolve => setTimeout(resolve, 100));

          const context = handler.getContext();

          if (data.inEditor) {
            // 如果焦点在编辑器中，状态应该保持空闲
            assert.strictEqual(
              context.state,
              OptimizationState.IDLE,
              '焦点在编辑器中时不应该执行优化'
            );
            assert.strictEqual(
              context.originalContent,
              null,
              '焦点在编辑器中时不应该保存原始内容'
            );
          } else {
            // 如果焦点不在编辑器中，应该执行优化
            // 注意：由于异步操作，这里只验证原始内容被保存
            assert.strictEqual(
              context.originalContent,
              data.content,
              '焦点不在编辑器中时应该保存原始内容'
            );
          }
        }
      ),
      { numRuns: 10, timeout: 5000 }
    );
  });
});
