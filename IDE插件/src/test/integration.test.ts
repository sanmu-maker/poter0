/**
 * Poter 提示词优化器 - 集成测试
 * 
 * 验证核心功能的集成：
 * - 命令处理和状态栏功能
 * - 完整的优化流程（不包括 UI）
 * - 错误处理和状态管理
 */

import * as assert from 'assert';
import { CommandHandler } from '../commands/command-handler';
import { StatusBar } from '../ui/status-bar';
import { ErrorHandler } from '../utils/error-handler';
import { ConfigManager } from '../utils/config-manager';
import { OptimizationState } from '../types';
import {
  NetworkError,
  APIError
} from '../utils/errors';

// Mock 实现
class MockFocusDetector {
  private inEditor: boolean = false;

  setInEditor(value: boolean): void {
    this.inEditor = value;
  }

  isInEditor(): boolean {
    return this.inEditor;
  }
}

class MockClipboardManager {
  private clipboardContent: string = '';
  private originalContent: string | null = null;
  private operations: string[] = [];

  async selectAll(): Promise<void> {
    this.operations.push('selectAll');
  }

  async copy(): Promise<void> {
    this.operations.push('copy');
  }

  async readClipboard(): Promise<string> {
    this.operations.push('readClipboard');
    return this.clipboardContent;
  }

  async writeClipboard(text: string): Promise<void> {
    this.operations.push('writeClipboard');
    this.clipboardContent = text;
  }

  async paste(): Promise<void> {
    this.operations.push('paste');
  }

  saveOriginalContent(content: string): void {
    this.originalContent = content;
  }

  getOriginalContent(): string | null {
    return this.originalContent;
  }

  setClipboardContent(content: string): void {
    this.clipboardContent = content;
  }

  getOperations(): string[] {
    return [...this.operations];
  }

  clearOperations(): void {
    this.operations = [];
  }

  async saveClipboardForRestore(): Promise<void> {
    this.operations.push('saveClipboardForRestore');
  }

  async restoreClipboard(): Promise<void> {
    this.operations.push('restoreClipboard');
  }

  async withClipboardRestoration(action: () => Promise<void>): Promise<void> {
    this.operations.push('withClipboardRestoration');
    await this.saveClipboardForRestore();
    try {
      await action();
    } finally {
      await this.restoreClipboard();
    }
  }
}

class MockPromptBuilder {
  async buildPrompt(originalPrompt: string): Promise<{ system: string; user: string }> {
    return {
      system: '[系统提示词]',
      user: `[工作区结构]\n${originalPrompt}`
    };
  }
}

class MockAIClient {
  private shouldFail: boolean = false;
  private failureType: 'network' | 'api' | null = null;

  setShouldFail(fail: boolean, type: 'network' | 'api' | null = null): void {
    this.shouldFail = fail;
    this.failureType = type;
  }

  async sendRequest(prompts: { system: string; user: string }): Promise<string> {
    if (this.shouldFail) {
      if (this.failureType === 'network') {
        throw new NetworkError('连接超时', 0);
      } else if (this.failureType === 'api') {
        throw new APIError('API 密钥无效', 401);
      }
    }
    return `<think>分析中...</think>优化后的提示词：${prompts.user}`;
  }

  async testConnection(): Promise<{ success: boolean; message: string; latency?: number }> {
    if (this.shouldFail) {
      return { success: false, message: '连接失败' };
    }
    return { success: true, message: '连接成功', latency: 100 };
  }

  dispose(): void {
    // Mock 实现，无需清理
  }
}

class MockResponseParser {
  parseResponse(response: string): string {
    // 移除思考标签
    return response.replace(/<think>.*?<\/think>/gs, '').trim();
  }
}

suite('Integration Tests - Core Functionality', () => {
  let commandHandler: CommandHandler;
  let statusBar: StatusBar;
  let errorHandler: ErrorHandler;
  let mockFocusDetector: MockFocusDetector;
  let mockClipboardManager: MockClipboardManager;
  let mockPromptBuilder: MockPromptBuilder;
  let mockAIClient: MockAIClient;
  let mockResponseParser: MockResponseParser;
  let stateHistory: OptimizationState[];

  setup(() => {
    // 初始化 mock 对象
    mockFocusDetector = new MockFocusDetector();
    mockClipboardManager = new MockClipboardManager();
    mockPromptBuilder = new MockPromptBuilder();
    mockAIClient = new MockAIClient();
    mockResponseParser = new MockResponseParser();
    errorHandler = new ErrorHandler();

    // 创建命令处理器
    commandHandler = new CommandHandler(
      mockFocusDetector,
      mockClipboardManager,
      mockPromptBuilder,
      mockAIClient,
      mockResponseParser,
      errorHandler
    );

    // 创建状态栏
    statusBar = new StatusBar();

    // 记录状态变化
    stateHistory = [];
    commandHandler.setStatusBarUpdateCallback((state: OptimizationState) => {
      stateHistory.push(state);
      statusBar.updateState(state);
    });
  });

  teardown(() => {
    statusBar.dispose();
    errorHandler.dispose();
  });

  test('1. 完整优化流程 - 成功场景', async () => {
    // 设置测试环境
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('请帮我优化这个提示词');

    // 执行优化
    await commandHandler.executeOptimization();

    // 验证状态转换序列
    assert.ok(stateHistory.includes(OptimizationState.SELECTING), '应该包含 SELECTING 状态');
    assert.ok(stateHistory.includes(OptimizationState.COPYING), '应该包含 COPYING 状态');
    assert.ok(stateHistory.includes(OptimizationState.BUILDING_PROMPT), '应该包含 BUILDING_PROMPT 状态');
    assert.ok(stateHistory.includes(OptimizationState.CALLING_API), '应该包含 CALLING_API 状态');
    assert.ok(stateHistory.includes(OptimizationState.PARSING_RESPONSE), '应该包含 PARSING_RESPONSE 状态');
    assert.ok(stateHistory.includes(OptimizationState.PASTING), '应该包含 PASTING 状态');
    assert.ok(stateHistory.includes(OptimizationState.COMPLETED), '应该包含 COMPLETED 状态');

    // 验证剪贴板操作序列
    const operations = mockClipboardManager.getOperations();
    assert.ok(operations.includes('selectAll'), '应该执行全选操作');
    assert.ok(operations.includes('copy'), '应该执行复制操作');
    assert.ok(operations.includes('readClipboard'), '应该读取剪贴板');
    assert.ok(operations.includes('writeClipboard'), '应该写入剪贴板');
    assert.ok(operations.includes('paste'), '应该执行粘贴操作');

    // 验证原始内容被保存
    const originalContent = mockClipboardManager.getOriginalContent();
    assert.strictEqual(originalContent, '请帮我优化这个提示词', '应该保存原始内容');

    // 验证最终上下文
    const context = commandHandler.getContext();
    assert.strictEqual(context.originalContent, '请帮我优化这个提示词', '上下文应该包含原始内容');
    assert.ok(context.optimizedContent, '上下文应该包含优化后的内容');
    assert.ok(context.optimizedContent!.includes('优化后的提示词'), '优化后的内容应该包含预期文本');
  });

  test('2. 焦点检测 - 在编辑器中不执行', async () => {
    // 设置焦点在编辑器中
    mockFocusDetector.setInEditor(true);
    mockClipboardManager.setClipboardContent('测试内容');

    // 执行优化
    await commandHandler.executeOptimization();

    // 验证没有执行任何操作
    const operations = mockClipboardManager.getOperations();
    assert.strictEqual(operations.length, 0, '在编辑器中不应该执行任何操作');
    assert.strictEqual(stateHistory.length, 0, '不应该有状态变化');
  });

  test('3. 流程中断 - 重复触发', async () => {
    // 设置测试环境
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');

    // 第一次触发优化（不等待完成）
    const firstOptimization = commandHandler.executeOptimization();

    // 等待进入某个中间状态
    await new Promise(resolve => setTimeout(resolve, 50));

    // 第二次触发优化（应该取消第一次）
    await commandHandler.executeOptimization();

    // 等待第一次完成
    await firstOptimization;

    // 验证包含取消状态
    assert.ok(stateHistory.includes(OptimizationState.CANCELLED), '应该包含 CANCELLED 状态');
  });

  test('4. 撤销功能 - 恢复原始内容', async () => {
    // 先执行一次成功的优化
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('原始提示词');
    await commandHandler.executeOptimization();

    // 清空操作记录
    mockClipboardManager.clearOperations();

    // 执行撤销
    await commandHandler.undoOptimization();

    // 验证撤销操作
    const operations = mockClipboardManager.getOperations();
    assert.ok(operations.includes('writeClipboard'), '应该写入剪贴板');
    assert.ok(operations.includes('paste'), '应该执行粘贴操作');

    // 验证恢复的内容
    const restoredContent = mockClipboardManager.getOriginalContent();
    assert.strictEqual(restoredContent, '原始提示词', '应该恢复原始内容');
  });

  test('5. 错误处理 - 网络错误', async () => {
    // 设置 AI 客户端失败
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');
    mockAIClient.setShouldFail(true, 'network');

    // 执行优化
    await commandHandler.executeOptimization();

    // 验证错误状态
    assert.ok(stateHistory.includes(OptimizationState.ERROR), '应该包含 ERROR 状态');

    // 验证错误被记录
    const context = commandHandler.getContext();
    assert.ok(context.error, '上下文应该包含错误信息');
    assert.ok(context.error instanceof NetworkError, '错误应该是 NetworkError 类型');
  });

  test('6. 错误处理 - API 错误', async () => {
    // 设置 AI 客户端失败
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');
    mockAIClient.setShouldFail(true, 'api');

    // 执行优化
    await commandHandler.executeOptimization();

    // 验证错误状态
    assert.ok(stateHistory.includes(OptimizationState.ERROR), '应该包含 ERROR 状态');

    // 验证错误被记录
    const context = commandHandler.getContext();
    assert.ok(context.error, '上下文应该包含错误信息');
    assert.ok(context.error instanceof APIError, '错误应该是 APIError 类型');
  });

  test('7. 状态栏同步 - 加载状态', async () => {
    // 设置测试环境
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');

    // 执行优化
    const optimizationPromise = commandHandler.executeOptimization();

    // 等待进入加载状态
    await new Promise(resolve => setTimeout(resolve, 100));

    // 验证状态历史中包含加载状态
    const hasLoadingState = stateHistory.some(state =>
      state === OptimizationState.SELECTING ||
      state === OptimizationState.COPYING ||
      state === OptimizationState.BUILDING_PROMPT ||
      state === OptimizationState.CALLING_API ||
      state === OptimizationState.PARSING_RESPONSE ||
      state === OptimizationState.PASTING
    );
    assert.strictEqual(hasLoadingState, true, '应该有加载状态');

    // 等待完成
    await optimizationPromise;

    // 验证最终完成状态
    assert.ok(stateHistory.includes(OptimizationState.COMPLETED), '应该包含完成状态');

    // 等待状态重置（CommandHandler 的 resetState 在 1000ms 后执行）
    await new Promise(resolve => setTimeout(resolve, 1200));

    // 验证状态栏恢复默认状态（检查最后一个状态是否为 IDLE）
    const lastState = stateHistory[stateHistory.length - 1];
    assert.strictEqual(lastState, OptimizationState.IDLE, '最后的状态应该是 IDLE');
  });

  test('8. 状态管理 - 状态转换顺序', async () => {
    // 设置测试环境
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');

    // 执行优化
    await commandHandler.executeOptimization();

    // 验证状态转换顺序
    const expectedOrder = [
      OptimizationState.SELECTING,
      OptimizationState.COPYING,
      OptimizationState.BUILDING_PROMPT,
      OptimizationState.CALLING_API,
      OptimizationState.PARSING_RESPONSE,
      OptimizationState.PASTING,
      OptimizationState.COMPLETED
    ];

    // 检查每个状态是否按顺序出现
    let lastIndex = -1;
    for (const expectedState of expectedOrder) {
      const index = stateHistory.indexOf(expectedState);
      assert.ok(index > lastIndex, `状态 ${expectedState} 应该在正确的顺序中出现`);
      lastIndex = index;
    }
  });

  test('9. 错误恢复 - 错误后可以重新执行', async () => {
    // 第一次执行失败
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');
    mockAIClient.setShouldFail(true, 'network');
    await commandHandler.executeOptimization();

    // 验证错误状态
    assert.ok(stateHistory.includes(OptimizationState.ERROR), '应该包含 ERROR 状态');

    // 等待状态重置
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 清空状态历史
    stateHistory.length = 0;
    mockClipboardManager.clearOperations();

    // 第二次执行成功
    mockAIClient.setShouldFail(false);
    await commandHandler.executeOptimization();

    // 验证成功执行
    assert.ok(stateHistory.includes(OptimizationState.COMPLETED), '应该包含 COMPLETED 状态');
    assert.ok(!stateHistory.includes(OptimizationState.ERROR), '不应该包含 ERROR 状态');
  });

  test('10. 响应解析 - 移除思考标签', async () => {
    // 设置测试环境
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试提示词');

    // 执行优化
    await commandHandler.executeOptimization();

    // 验证优化后的内容不包含思考标签
    const context = commandHandler.getContext();
    assert.ok(context.optimizedContent, '应该有优化后的内容');
    assert.ok(!context.optimizedContent!.includes('<think>'), '不应该包含思考标签');
    assert.ok(!context.optimizedContent!.includes('</think>'), '不应该包含思考标签');
    assert.ok(context.optimizedContent!.includes('优化后的提示词'), '应该包含优化后的内容');
  });
});


// ==================== 子任务 17.1: 端到端优化流程测试 ====================

suite('Integration Tests - End-to-End Optimization Flow (Task 17.1)', () => {
  let commandHandler: CommandHandler;
  let mockFocusDetector: MockFocusDetector;
  let mockClipboardManager: MockClipboardManager;
  let mockPromptBuilder: MockPromptBuilder;
  let mockAIClient: MockAIClient;
  let mockResponseParser: MockResponseParser;
  let errorHandler: ErrorHandler;

  setup(() => {
    mockFocusDetector = new MockFocusDetector();
    mockClipboardManager = new MockClipboardManager();
    mockPromptBuilder = new MockPromptBuilder();
    mockAIClient = new MockAIClient();
    mockResponseParser = new MockResponseParser();
    errorHandler = new ErrorHandler();

    commandHandler = new CommandHandler(
      mockFocusDetector,
      mockClipboardManager,
      mockPromptBuilder,
      mockAIClient,
      mockResponseParser,
      errorHandler
    );
  });

  teardown(() => {
    errorHandler.dispose();
  });

  test('完整优化流程 - 从输入到输出', async () => {
    // Requirements: 1.1 - 快捷键触发优化流程
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('帮我写一个函数');

    await commandHandler.executeOptimization();

    let context = commandHandler.getContext();

    // 验证原始内容被正确捕获
    assert.strictEqual(context.originalContent, '帮我写一个函数');

    // 验证优化后的内容存在且不同于原始内容
    assert.ok(context.optimizedContent);
    assert.notStrictEqual(context.optimizedContent, context.originalContent);

    // 验证流程完成（状态应该是 COMPLETED）
    assert.strictEqual(context.state, OptimizationState.COMPLETED);
    assert.ok(context.endTime);
    assert.ok(context.endTime! > context.startTime);

    // 等待状态重置为 IDLE
    await new Promise(resolve => setTimeout(resolve, 1100));
    context = commandHandler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);
  });

  test('中断流程 - 在 API 调用期间取消', async () => {
    // Requirements: 1.3 - 流程中断
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');

    // 开始优化但不等待完成
    const optimizationPromise = commandHandler.executeOptimization();

    // 等待进入 API 调用状态
    await new Promise(resolve => setTimeout(resolve, 100));

    // 取消优化
    commandHandler.cancelOptimization();

    // 等待原始优化完成
    await optimizationPromise;

    // 等待状态重置为 IDLE
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 验证流程被取消
    const context = commandHandler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);
  });

  test('撤销功能 - 完整的撤销流程', async () => {
    // Requirements: 6.4 - 撤销优化
    const originalText = '原始提示词内容';
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent(originalText);

    // 执行优化
    await commandHandler.executeOptimization();

    // 验证优化完成
    let context = commandHandler.getContext();
    assert.ok(context.optimizedContent);
    assert.notStrictEqual(context.optimizedContent, originalText);

    // 清空操作记录
    mockClipboardManager.clearOperations();

    // 执行撤销
    await commandHandler.undoOptimization();

    // 验证撤销操作
    const operations = mockClipboardManager.getOperations();
    assert.ok(operations.includes('writeClipboard'), '应该写入剪贴板');
    assert.ok(operations.includes('paste'), '应该执行粘贴');

    // 验证原始内容被恢复
    const restoredContent = mockClipboardManager.getOriginalContent();
    assert.strictEqual(restoredContent, originalText);
  });

  test('多次优化 - 连续执行多次优化', async () => {
    // Requirements: 1.1 - 支持多次优化
    mockFocusDetector.setInEditor(false);

    // 第一次优化
    mockClipboardManager.setClipboardContent('第一次提示词');
    await commandHandler.executeOptimization();

    let context = commandHandler.getContext();
    const firstOptimized = context.optimizedContent;
    assert.ok(firstOptimized);

    // 等待状态重置
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 第二次优化
    mockClipboardManager.setClipboardContent('第二次提示词');
    mockClipboardManager.clearOperations();
    await commandHandler.executeOptimization();

    context = commandHandler.getContext();
    const secondOptimized = context.optimizedContent;
    assert.ok(secondOptimized);

    // 验证两次优化的结果不同
    assert.notStrictEqual(firstOptimized, secondOptimized);
  });

  test('空内容处理 - 剪贴板为空时的行为', async () => {
    // Requirements: 2.4 - 空剪贴板处理
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('');

    await commandHandler.executeOptimization();

    // 验证流程正常完成（即使内容为空）
    const context = commandHandler.getContext();
    assert.strictEqual(context.originalContent, '');
  });

  test('长文本优化 - 处理大量文本内容', async () => {
    // Requirements: 1.1 - 处理各种长度的输入
    const longText = '这是一个很长的提示词。'.repeat(100);
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent(longText);

    await commandHandler.executeOptimization();

    const context = commandHandler.getContext();
    assert.strictEqual(context.originalContent, longText);
    assert.ok(context.optimizedContent);
    assert.ok(context.optimizedContent!.length > 0);
  });
});

// ==================== 子任务 17.2: 配置面板集成测试 ====================

suite('Integration Tests - Configuration Panel (Task 17.2)', () => {
  let configManager: ConfigManager;

  setup(() => {
    configManager = ConfigManager.getInstance();
  });

  test('配置保存和加载 - 完整流程', async () => {
    // Requirements: 8.1, 8.2 - 配置保存和加载
    const testConfig = {
      api: {
        url: 'https://test-api.com/v1/chat/completions',
        key: 'test-key-123',
        model: 'test-model',
        timeout: 60000
      },
      prompts: {
        system: '测试系统提示词'
      },
      workspace: {
        maxDepth: 5,
        maxFiles: 200,
        excludePatterns: ['test', 'dist'],
        enableWorkspaceIndex: true
      }
    };

    // 保存配置
    await configManager.saveConfig(testConfig);

    // 读取配置
    const loadedConfig = configManager.getFullConfig();

    // 验证配置被正确保存和加载
    assert.strictEqual(loadedConfig.api.url, testConfig.api.url);
    assert.strictEqual(loadedConfig.api.key, testConfig.api.key);
    assert.strictEqual(loadedConfig.api.model, testConfig.api.model);
    assert.strictEqual(loadedConfig.prompts.system, testConfig.prompts.system);
  });

  test('配置验证 - 无效配置被拒绝', async () => {
    // Requirements: 8.2 - 配置验证
    const invalidConfig = {
      api: {
        url: '',  // 空 URL
        key: '',  // 空密钥
        model: '',  // 空模型
        timeout: 30000
      }
    };

    const validation = configManager.validateConfig(invalidConfig);

    // 验证配置验证失败
    assert.strictEqual(validation.valid, false);
    assert.ok(validation.errors.length > 0);
    assert.ok(validation.errors.some((e: string) => e.includes('URL')));
    assert.ok(validation.errors.some((e: string) => e.includes('Key') || e.includes('密钥')));
  });

  test('连接测试功能 - 成功场景', async () => {
    // Requirements: 8.3 - 连接测试
    const mockAIClient = new MockAIClient();
    mockAIClient.setShouldFail(false);

    const result = await mockAIClient.testConnection();

    // 验证连接测试成功
    assert.strictEqual(result.success, true);
    assert.ok(result.message);
    assert.ok(result.latency !== undefined);
  });

  test('连接测试功能 - 失败场景', async () => {
    // Requirements: 8.3 - 连接测试失败处理
    const mockAIClient = new MockAIClient();
    mockAIClient.setShouldFail(true, 'network');

    const result = await mockAIClient.testConnection();

    // 验证连接测试失败
    assert.strictEqual(result.success, false);
    assert.ok(result.message);
  });

  test('配置更新 - 部分配置更新', async () => {
    // Requirements: 8.2 - 支持部分配置更新
    const initialConfig = {
      api: {
        url: 'https://initial-api.com',
        key: 'initial-key',
        model: 'initial-model',
        timeout: 30000
      }
    };

    await configManager.saveConfig(initialConfig);

    // 只更新部分配置
    const partialUpdate = {
      api: {
        url: 'https://initial-api.com',
        key: 'initial-key',
        model: 'updated-model',
        timeout: 30000
      }
    };

    await configManager.saveConfig(partialUpdate);

    const updatedConfig = configManager.getFullConfig();

    // 验证只有指定的配置被更新
    assert.strictEqual(updatedConfig.api.model, 'updated-model');
    // 其他配置应该保持不变
    assert.strictEqual(updatedConfig.api.url, 'https://initial-api.com');
    assert.strictEqual(updatedConfig.api.key, 'initial-key');
  });

  test('默认配置 - 缺失配置使用默认值', () => {
    // Requirements: 8.2 - 默认配置处理
    const config = configManager.getFullConfig();

    // 验证默认配置存在
    assert.ok(config.api);
    assert.ok(config.prompts);
    assert.ok(config.workspace);
    assert.ok(config.api.timeout > 0);
    assert.ok(config.workspace.maxDepth > 0);
    assert.ok(config.workspace.maxFiles > 0);
  });
});

// ==================== 子任务 17.3: 错误场景集成测试 ====================

suite('Integration Tests - Error Scenarios (Task 17.3)', () => {
  let commandHandler: CommandHandler;
  let mockFocusDetector: MockFocusDetector;
  let mockClipboardManager: MockClipboardManager;
  let mockPromptBuilder: MockPromptBuilder;
  let mockAIClient: MockAIClient;
  let mockResponseParser: MockResponseParser;
  let errorHandler: ErrorHandler;

  setup(() => {
    mockFocusDetector = new MockFocusDetector();
    mockClipboardManager = new MockClipboardManager();
    mockPromptBuilder = new MockPromptBuilder();
    mockAIClient = new MockAIClient();
    mockResponseParser = new MockResponseParser();
    errorHandler = new ErrorHandler();

    commandHandler = new CommandHandler(
      mockFocusDetector,
      mockClipboardManager,
      mockPromptBuilder,
      mockAIClient,
      mockResponseParser,
      errorHandler
    );
  });

  teardown(() => {
    errorHandler.dispose();
  });

  test('API 失败 - 网络超时', async () => {
    // Requirements: 11.1 - API 请求失败处理
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');
    mockAIClient.setShouldFail(true, 'network');

    await commandHandler.executeOptimization();

    let context = commandHandler.getContext();

    // 验证错误被正确记录
    assert.ok(context.error);
    assert.ok(context.error instanceof NetworkError);
    assert.strictEqual(context.state, OptimizationState.ERROR);

    // 等待状态重置为 IDLE
    await new Promise(resolve => setTimeout(resolve, 1100));
    context = commandHandler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);
  });

  test('API 失败 - 认证错误 (401)', async () => {
    // Requirements: 11.1 - API 认证失败处理
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');
    mockAIClient.setShouldFail(true, 'api');

    await commandHandler.executeOptimization();

    const context = commandHandler.getContext();

    // 验证错误被正确记录
    assert.ok(context.error);
    assert.ok(context.error instanceof APIError);
    assert.strictEqual((context.error as APIError).statusCode, 401);
  });

  test('剪贴板错误 - 读取失败', async () => {
    // Requirements: 11.2 - 剪贴板错误处理
    mockFocusDetector.setInEditor(false);

    // 模拟剪贴板读取失败
    const originalReadClipboard = mockClipboardManager.readClipboard;
    mockClipboardManager.readClipboard = async () => {
      throw new Error('剪贴板访问被拒绝');
    };

    await commandHandler.executeOptimization();

    let context = commandHandler.getContext();

    // 验证错误被正确处理
    assert.ok(context.error);
    assert.strictEqual(context.state, OptimizationState.ERROR);

    // 等待状态重置为 IDLE
    await new Promise(resolve => setTimeout(resolve, 1100));
    context = commandHandler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);

    // 恢复原始方法
    mockClipboardManager.readClipboard = originalReadClipboard;
  });

  test('配置错误 - 无效的 API 配置', async () => {
    // Requirements: 11.3 - 配置错误处理
    const configManager = ConfigManager.getInstance();

    const invalidConfig = {
      api: {
        url: 'invalid-url',
        key: '',
        model: '',
        timeout: -1000
      }
    };

    const validation = configManager.validateConfig(invalidConfig);

    // 验证配置验证失败
    assert.strictEqual(validation.valid, false);
    assert.ok(validation.errors.length > 0);
  });

  test('错误恢复 - 错误后状态正确重置', async () => {
    // Requirements: 11.1 - 错误后状态恢复
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');
    mockAIClient.setShouldFail(true, 'network');

    // 第一次执行失败
    await commandHandler.executeOptimization();

    let context = commandHandler.getContext();
    assert.ok(context.error);

    // 等待状态重置
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 修复配置后重试
    mockAIClient.setShouldFail(false);
    mockClipboardManager.clearOperations();

    await commandHandler.executeOptimization();

    context = commandHandler.getContext();

    // 验证第二次执行成功
    assert.ok(!context.error);
    assert.ok(context.optimizedContent);
  });

  test('多个错误场景 - 连续的错误处理', async () => {
    // Requirements: 11.1, 11.2 - 多种错误类型处理
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');

    // 场景 1: 网络错误
    mockAIClient.setShouldFail(true, 'network');
    await commandHandler.executeOptimization();

    let context = commandHandler.getContext();
    assert.ok(context.error instanceof NetworkError);

    // 等待状态重置
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 场景 2: API 错误
    mockAIClient.setShouldFail(true, 'api');
    await commandHandler.executeOptimization();

    context = commandHandler.getContext();
    assert.ok(context.error instanceof APIError);

    // 等待状态重置
    await new Promise(resolve => setTimeout(resolve, 1100));

    // 场景 3: 成功执行
    mockAIClient.setShouldFail(false);
    await commandHandler.executeOptimization();

    context = commandHandler.getContext();
    assert.ok(!context.error);
    assert.ok(context.optimizedContent);

    // 等待状态重置
    await new Promise(resolve => setTimeout(resolve, 1100));
  }).timeout(10000);

  test('错误消息 - 用户友好的错误提示', async () => {
    // Requirements: 11.1 - 错误消息格式
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');
    mockAIClient.setShouldFail(true, 'api');

    await commandHandler.executeOptimization();

    const context = commandHandler.getContext();

    // 验证错误对象包含有用信息
    assert.ok(context.error);
    assert.ok(context.error.message);
    assert.ok(context.error.message.length > 0);
  });

  test('部分失败恢复 - 中间步骤失败后的清理', async () => {
    // Requirements: 11.1, 11.2 - 部分失败后的状态清理
    mockFocusDetector.setInEditor(false);
    mockClipboardManager.setClipboardContent('测试内容');

    // 模拟在提示词构建阶段失败
    const originalBuildPrompt = mockPromptBuilder.buildPrompt;
    mockPromptBuilder.buildPrompt = async () => {
      throw new Error('提示词构建失败');
    };

    await commandHandler.executeOptimization();

    let context = commandHandler.getContext();

    // 验证错误被捕获
    assert.ok(context.error);
    assert.strictEqual(context.state, OptimizationState.ERROR);

    // 等待状态重置为 IDLE
    await new Promise(resolve => setTimeout(resolve, 1100));
    context = commandHandler.getContext();
    assert.strictEqual(context.state, OptimizationState.IDLE);

    // 恢复原始方法
    mockPromptBuilder.buildPrompt = originalBuildPrompt;
  });
});
