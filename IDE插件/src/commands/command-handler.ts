/**
 * Poter 提示词优化器 - 命令处理器
 * 
 * 负责注册和管理快捷键命令，协调优化流程的各个步骤，
 * 处理流程中断和错误，实现撤销功能。
 */

import * as vscode from 'vscode';
import { FocusDetector, IFocusDetector } from '../utils/focus-detector';
import { ClipboardManager, IClipboardManager } from '../utils/clipboard-manager';
import { PromptBuilder, IPromptBuilder } from '../utils/prompt-builder';
import { AIClient, IAIClient } from '../utils/ai-client';
import { ResponseParser, IResponseParser } from '../utils/response-parser';
import { ErrorHandler, IErrorHandler } from '../utils/error-handler';
import { ConfigManager } from '../utils/config-manager';
import { OptimizationState, OptimizationContext } from '../types';
import { COMMANDS, DELAYS } from '../utils/constants';
import { logger } from '../utils/logger';

/**
 * 命令处理器接口
 */
export interface ICommandHandler {
  /**
   * 注册优化命令和快捷键
   */
  registerCommands(context: vscode.ExtensionContext): void;

  /**
   * 执行优化流程
   */
  executeOptimization(): Promise<void>;

  /**
   * 终止当前优化流程
   */
  cancelOptimization(): void;

  /**
   * 撤销上一次优化
   */
  undoOptimization(): Promise<void>;

  /**
   * 获取当前优化上下文
   */
  getContext(): OptimizationContext;
}

/**
 * 命令处理器实现
 * 
 * 协调所有核心模块，管理优化流程的完整生命周期。
 * 支持流程中断和撤销功能。
 */
export class CommandHandler implements ICommandHandler {
  private context: OptimizationContext;
  private focusDetector: IFocusDetector;
  private clipboardManager: IClipboardManager;
  private promptBuilder: IPromptBuilder;
  private aiClient: IAIClient;
  private responseParser: IResponseParser;
  private errorHandler: IErrorHandler;
  private statusBarUpdateCallback?: (state: OptimizationState) => void;

  private useCustomAIClient: boolean = false;

  constructor(
    focusDetector?: IFocusDetector,
    clipboardManager?: IClipboardManager,
    promptBuilder?: IPromptBuilder,
    aiClient?: IAIClient,
    responseParser?: IResponseParser,
    errorHandler?: IErrorHandler
  ) {
    // 初始化优化上下文
    this.context = {
      state: OptimizationState.IDLE,
      originalContent: null,
      optimizedContent: null,
      startTime: 0,
      endTime: null,
      error: null
    };

    // 初始化核心模块（支持依赖注入以便测试）
    this.focusDetector = focusDetector || new FocusDetector();
    this.clipboardManager = clipboardManager || new ClipboardManager();
    this.promptBuilder = promptBuilder || new PromptBuilder();

    // AIClient 需要配置，从 ConfigManager 获取
    if (aiClient) {
      this.aiClient = aiClient;
      this.useCustomAIClient = true;
    } else {
      const configManager = ConfigManager.getInstance();
      const apiConfig = configManager.getAPIConfig();
      this.aiClient = new AIClient(apiConfig);
    }

    this.responseParser = responseParser || new ResponseParser();
    this.errorHandler = errorHandler || new ErrorHandler();
  }

  /**
   * 设置状态栏更新回调
   * @param callback 状态更新回调函数
   */
  setStatusBarUpdateCallback(callback: (state: OptimizationState) => void): void {
    this.statusBarUpdateCallback = callback;
  }

  /**
   * 注册优化命令和快捷键
   * @param context VSCode 扩展上下文
   */
  registerCommands(context: vscode.ExtensionContext): void {
    // 注册优化命令
    const optimizeCommand = vscode.commands.registerCommand(
      COMMANDS.OPTIMIZE,
      async () => {
        logger.info('📢 收到优化命令调用');
        await this.executeOptimization();
      }
    );

    // 注册取消命令
    const cancelCommand = vscode.commands.registerCommand(
      COMMANDS.CANCEL,
      () => {
        this.cancelOptimization();
      }
    );

    // 注册撤销命令
    const undoCommand = vscode.commands.registerCommand(
      COMMANDS.UNDO,
      async () => {
        await this.undoOptimization();
      }
    );

    // 将命令添加到订阅列表
    context.subscriptions.push(optimizeCommand, cancelCommand, undoCommand);
  }

  /**
   * 执行优化流程
   * 
   * 完整流程：
   * 1. 检查焦点位置
   * 2. 检查流程状态（防止重复触发）
   * 3. 全选并复制输入框内容
   * 4. 构建提示词
   * 5. 调用 AI API
   * 6. 解析响应
   * 7. 粘贴优化结果
   * 
   * Requirements: 1.1, 1.3, 1.4, 1.5
   */
  async executeOptimization(): Promise<void> {
    try {
      logger.separator();
      logger.info('🚀 触发优化命令');

      // 1. 检查焦点位置 - 如果在编辑器中则不执行
      logger.info('检查焦点位置...');
      if (this.focusDetector.isInEditor()) {
        logger.info('❌ 焦点在编辑器中，取消执行');
        return;
      }
      logger.info('✓ 焦点不在编辑器中，继续执行');

      // 2. 检查流程状态 - 如果正在进行中则终止当前流程
      logger.info(`当前状态: ${this.getStateName(this.context.state)}`);
      if (this.context.state !== OptimizationState.IDLE) {
        logger.warn('已有优化流程正在进行，取消当前流程');
        this.cancelOptimization();
        return;
      }

      // 初始化上下文
      logger.info('初始化优化上下文...');
      this.context = {
        state: OptimizationState.IDLE,
        originalContent: null,
        optimizedContent: null,
        startTime: Date.now(),
        endTime: null,
        error: null
      };

      // [FIX]: 重新获取配置和 API Key，防止初始化时 Key 尚未加载
      // 如果使用了自定义 AIClient (如 Mock)，则跳过更新
      if (!this.useCustomAIClient) {
        logger.info('从 ConfigManager 刷新 API 配置...');
        const configManager = ConfigManager.getInstance();
        const apiKey = await configManager.getApiKey(); // 显式等待 Secret 加载

        const apiConfig = configManager.getAPIConfig();
        // 确保使用最新的 Key
        if (apiKey) {
          apiConfig.key = apiKey;
        }

        // 更新或重新创建 AIClient
        this.aiClient = new AIClient(apiConfig);
      }

      // [Update] 使用 withClipboardRestoration 包装涉及剪贴板的操作
      await this.clipboardManager.withClipboardRestoration(async () => {
        // 3. 全选并复制输入框内容
        logger.info('[步骤 2/7] 全选并复制输入框内容...');
        await this.selectAndCopyContent();
        logger.info('✓ 内容已复制到剪贴板');

        // 4. 读取剪贴板内容
        logger.info('[步骤 3/7] 读取剪贴板内容...');
        const originalPrompt = await this.readClipboardContent();
        logger.info(`✓ 已读取原始内容 (${originalPrompt.length} 字符)`);

        // 5. 构建提示词
        logger.info('[步骤 4/7] 构建优化提示词...');
        const finalPrompt = await this.buildPrompt(originalPrompt);
        logger.info(`✓ 提示词构建完成 (System: ${finalPrompt.system.length}, User: ${finalPrompt.user.length} 字符)`);

        // 6. 调用 AI API
        logger.info('[步骤 5/7] 调用 AI API...');
        const apiResponse = await this.callAI(finalPrompt);
        logger.info(`✓ API 响应成功 (${apiResponse.length} 字符)`);

        // 7. 解析响应
        logger.info('[步骤 6/7] 解析 API 响应...');
        const optimizedPrompt = await this.parseResponse(apiResponse);
        logger.info(`✓ 响应解析完成 (${optimizedPrompt.length} 字符)`);

        // 8. 粘贴优化结果
        logger.info('[步骤 7/7] 粘贴优化结果...');
        await this.pasteOptimizedContent(optimizedPrompt);
        logger.info('✓ 优化结果已粘贴');
      });

      // 剪贴板恢复由 withClipboardRestoration 自动处理

      // 10. 完成流程
      this.completeOptimization();
      logger.info('✅ 优化流程完成！');
      logger.separator();

    } catch (error) {
      logger.error('❌ 优化流程失败', error as Error);
      logger.separator();
      this.handleError(error as Error, 'executeOptimization');
    }
  }

  /**
   * 终止当前优化流程
   * 
   * Requirements: 1.3, 1.5, 7.5
   */
  cancelOptimization(): void {
    if (this.context.state === OptimizationState.IDLE) {
      return;
    }

    logger.separator();
    logger.warn('⚠️ 取消优化流程');
    logger.info(`当前状态: ${this.getStateName(this.context.state)}`);

    // 更新状态为已取消
    this.updateState(OptimizationState.CANCELLED);
    this.context.endTime = Date.now();

    // 显示取消提示
    vscode.window.showInformationMessage('优化流程已取消');
    logger.info('✓ 优化流程已取消');
    logger.separator();

    // 重置状态
    this.resetState();
  }

  /**
   * 撤销上一次优化
   * 
   * 恢复原始内容到输入框
   * 
   * Requirements: 6.4
   */
  async undoOptimization(): Promise<void> {
    try {
      logger.separator();
      logger.info('↩️ 执行撤销操作');

      // 检查是否有原始内容可以恢复
      const originalContent = this.clipboardManager.getOriginalContent();
      if (!originalContent) {
        logger.warn('没有可撤销的优化操作');
        vscode.window.showWarningMessage('没有可撤销的优化操作');
        logger.separator();
        return;
      }

      logger.info(`恢复原始内容 (${originalContent.length} 字符)...`);

      // [FIX]: 像优化那样全选替换
      // 1. 执行全选（确保替换而不是追加）
      await this.clipboardManager.selectAll();
      await this.delay(30);

      // 2. 写入剪贴板
      await vscode.env.clipboard.writeText(originalContent);
      await this.delay(30);

      // 3. 执行粘贴
      await vscode.commands.executeCommand('editor.action.clipboardPasteAction');

      logger.info('✓ 已撤销优化');
      logger.separator();
      vscode.window.showInformationMessage('已撤销优化');

    } catch (error) {
      logger.error('❌ 撤销操作失败', error as Error);
      logger.separator();
      this.handleError(error as Error, 'undoOptimization');
    }
  }

  /**
   * 获取当前优化上下文
   */
  getContext(): OptimizationContext {
    return { ...this.context };
  }

  // ==================== 私有辅助方法 ====================

  /**
   * 全选并复制内容
   */
  private async selectAndCopyContent(): Promise<void> {
    this.updateState(OptimizationState.SELECTING);

    // 执行全选
    await this.clipboardManager.selectAll();
    // 增加延迟确保全选操作完成
    await this.delay(DELAYS.CLIPBOARD_OPERATION * 2);

    this.updateState(OptimizationState.COPYING);

    // 执行复制
    await this.clipboardManager.copy();
    // 增加延迟确保复制操作完成
    await this.delay(DELAYS.CLIPBOARD_OPERATION * 2);
  }

  /**
   * 读取剪贴板内容（带重试机制）
   */
  private async readClipboardContent(): Promise<string> {
    // 尝试最多3次读取剪贴板
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        logger.info(`尝试读取剪贴板 (第 ${attempt} 次)...`);
        const content = await this.clipboardManager.readClipboard();

        // 保存原始内容用于撤销（但不要覆盖 context.originalContent，那是用于剪贴板恢复的）
        this.clipboardManager.saveOriginalContent(content);

        return content;
      } catch (error) {
        lastError = error as Error;
        logger.warn(`第 ${attempt} 次读取失败: ${lastError.message}`);

        // 如果不是最后一次尝试，等待后重试
        if (attempt < 3) {
          await this.delay(DELAYS.CLIPBOARD_OPERATION * 2);
        }
      }
    }

    // 所有尝试都失败，抛出错误
    throw lastError || new Error('读取剪贴板失败');
  }

  /**
   * 构建提示词
   */
  private async buildPrompt(originalPrompt: string): Promise<{ system: string; user: string }> {
    this.updateState(OptimizationState.BUILDING_PROMPT);
    return await this.promptBuilder.buildPrompt(originalPrompt);
  }

  /**
   * 调用 AI API
   */
  private async callAI(prompts: { system: string; user: string }): Promise<string> {
    this.updateState(OptimizationState.CALLING_API);
    return await this.aiClient.sendRequest(prompts);
  }

  /**
   * 解析响应
   */
  private async parseResponse(response: string): Promise<string> {
    this.updateState(OptimizationState.PARSING_RESPONSE);
    return this.responseParser.parseResponse(response);
  }

  /**
   * 粘贴优化内容
   * [FIX]: 完全复用 vscode插件版 的 replaceFocusedSelection 逻辑
   * 流程：SelectAll → WriteClipboard → Paste → RestoreClipboard
   */
  private async pasteOptimizedContent(content: string): Promise<void> {
    this.updateState(OptimizationState.PASTING);

    // 保存优化后的内容
    this.context.optimizedContent = content;

    // [vscode插件版] 流程：
    // 1. 执行全选（确保替换而不是追加）
    await this.clipboardManager.selectAll();
    await this.delay(30);

    // 2. 写入剪贴板
    await vscode.env.clipboard.writeText(content);
    await this.delay(30);

    // 3. 执行粘贴
    await vscode.commands.executeCommand('editor.action.clipboardPasteAction');

    // [FIX]: 等待粘贴完成后再恢复剪贴板
    await this.delay(100);
  }

  /**
   * 完成优化流程
   */
  private completeOptimization(): void {
    this.updateState(OptimizationState.COMPLETED);
    this.context.endTime = Date.now();

    // 显示成功提示（如果配置启用）
    // 注意：这里简化处理，实际应该从配置读取
    // vscode.window.showInformationMessage('提示词优化完成');

    // 重置状态
    this.resetState();
  }

  /**
   * 处理错误
   */
  private handleError(error: Error, operation: string): void {
    this.updateState(OptimizationState.ERROR);
    this.context.error = error;
    this.context.endTime = Date.now();

    // 使用错误处理器处理错误
    this.errorHandler.handleError(error, {
      operation,
      state: this.context.state,
      timestamp: Date.now()
    });

    // 重置状态
    this.resetState();
  }

  /**
   * 更新流程状态
   */
  private updateState(state: OptimizationState): void {
    this.context.state = state;

    // 通知状态栏更新
    if (this.statusBarUpdateCallback) {
      this.statusBarUpdateCallback(state);
    }
  }

  /**
   * 重置状态到空闲
   */
  private resetState(): void {
    // 延迟重置，确保状态栏有时间显示最终状态
    setTimeout(() => {
      this.updateState(OptimizationState.IDLE);
    }, 1000);
  }

  /**
   * 延迟执行
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 获取状态的显示名称
   */
  private getStateName(state: OptimizationState): string {
    const stateNames: Record<OptimizationState, string> = {
      [OptimizationState.IDLE]: '空闲',
      [OptimizationState.SELECTING]: '正在全选',
      [OptimizationState.COPYING]: '正在复制',
      [OptimizationState.BUILDING_PROMPT]: '正在构建提示词',
      [OptimizationState.CALLING_API]: '正在调用API',
      [OptimizationState.PARSING_RESPONSE]: '正在解析响应',
      [OptimizationState.PASTING]: '正在粘贴',
      [OptimizationState.COMPLETED]: '已完成',
      [OptimizationState.CANCELLED]: '已取消',
      [OptimizationState.ERROR]: '错误'
    };
    return stateNames[state] || state;
  }
}
