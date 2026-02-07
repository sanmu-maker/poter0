/**
 * Poter 提示词优化器 - 剪贴板管理器
 * 
 * 负责执行系统级的全选、复制、粘贴操作，以及剪贴板内容的读写
 */

import * as vscode from 'vscode';
import { ClipboardError } from './errors';

/**
 * 剪贴板管理器接口
 */
export interface IClipboardManager {
  /**
   * 执行全选操作
   */
  selectAll(): Promise<void>;

  /**
   * 执行复制操作
   */
  copy(): Promise<void>;

  /**
   * 读取剪贴板内容
   */
  readClipboard(): Promise<string>;

  /**
   * 写入剪贴板内容
   */
  writeClipboard(text: string): Promise<void>;

  /**
   * 执行粘贴操作
   */
  paste(): Promise<void>;

  /**
   * 保存原始内容用于撤销
   */
  saveOriginalContent(content: string): void;

  /**
   * 获取保存的原始内容
   */
  getOriginalContent(): string | null;

  /**
   * 保存当前剪贴板内容（用于流程结束后恢复）
   */
  saveClipboardForRestore(): Promise<void>;

  /**
   * 恢复之前保存的剪贴板内容
   */
  restoreClipboard(): Promise<void>;

  /**
   * 在剪贴板保护上下文中执行操作
   * 确保无论操作成功与否，剪贴板都会被恢复
   */
  withClipboardRestoration(action: () => Promise<void>): Promise<void>;
}

/**
 * 剪贴板管理器实现
 */
export class ClipboardManager implements IClipboardManager {
  // 保存原始内容的栈，支持多次撤销
  private originalContentStack: string[] = [];

  // 操作间的延迟时间（毫秒）
  private readonly OPERATION_DELAY = 100;

  /**
   * 执行全选操作
   * 使用 VSCode 命令模拟 Ctrl/Cmd+A
   */
  async selectAll(): Promise<void> {
    try {
      await vscode.commands.executeCommand('editor.action.selectAll');
      // 添加延迟确保操作完成
      await this.delay(this.OPERATION_DELAY);
    } catch (error) {
      throw new ClipboardError(`全选操作失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 执行复制操作
   * 使用 VSCode 命令模拟 Ctrl/Cmd+C
   */
  async copy(): Promise<void> {
    try {
      await vscode.commands.executeCommand('editor.action.clipboardCopyAction');
      // 添加延迟确保操作完成
      await this.delay(this.OPERATION_DELAY);
    } catch (error) {
      throw new ClipboardError(`复制操作失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 读取剪贴板内容
   * 使用 VSCode 的剪贴板 API
   */
  async readClipboard(): Promise<string> {
    try {
      const content = await vscode.env.clipboard.readText();

      // 验证剪贴板内容不为空
      if (!content || content.trim().length === 0) {
        throw new ClipboardError('剪贴板内容为空。请确保：\n1. 输入框中有内容\n2. 焦点在正确的输入框上\n3. 已成功执行复制操作');
      }

      return content;
    } catch (error) {
      if (error instanceof ClipboardError) {
        throw error;
      }
      throw new ClipboardError(`读取剪贴板失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 写入剪贴板内容
   * 使用 VSCode 的剪贴板 API
   */
  async writeClipboard(text: string): Promise<void> {
    try {
      if (!text) {
        throw new ClipboardError('写入内容不能为空');
      }

      await vscode.env.clipboard.writeText(text);
      // 添加延迟确保操作完成
      await this.delay(this.OPERATION_DELAY);
    } catch (error) {
      if (error instanceof ClipboardError) {
        throw error;
      }
      throw new ClipboardError(`写入剪贴板失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 执行粘贴操作
   * 使用 VSCode 命令模拟 Ctrl/Cmd+V
   */
  async paste(): Promise<void> {
    try {
      await vscode.commands.executeCommand('editor.action.clipboardPasteAction');
      // 添加延迟确保操作完成
      await this.delay(this.OPERATION_DELAY);
    } catch (error) {
      throw new ClipboardError(`粘贴操作失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 保存原始内容用于撤销
   * 使用栈结构支持多次撤销
   */
  saveOriginalContent(content: string): void {
    this.originalContentStack.push(content);
  }

  /**
   * 获取保存的原始内容
   * 从栈中弹出最近保存的内容
   */
  getOriginalContent(): string | null {
    if (this.originalContentStack.length === 0) {
      return null;
    }
    return this.originalContentStack.pop() || null;
  }

  /**
   * 延迟辅助方法
   * @param ms 延迟时间（毫秒）
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ========== 剪贴板恢复功能（复用 vscode插件版 逻辑） ==========

  // 保存的剪贴板内容（用于流程结束后恢复）
  private savedClipboardContent: string | null = null;

  /**
   * 保存当前剪贴板内容（在执行任何复制操作之前调用）
   */
  async saveClipboardForRestore(): Promise<void> {
    try {
      this.savedClipboardContent = await vscode.env.clipboard.readText();
    } catch (error) {
      console.warn('[Poter] 保存剪贴板失败:', error);
      this.savedClipboardContent = null;
    }
  }

  /**
   * 恢复之前保存的剪贴板内容
   */
  async restoreClipboard(): Promise<void> {
    const config = vscode.workspace.getConfiguration('poter');
    const shouldRestore = config.get<boolean>('behavior.restoreClipboard', true);

    if (shouldRestore && this.savedClipboardContent !== null) {
      try {
        await vscode.env.clipboard.writeText(this.savedClipboardContent);
      } catch (error) {
        console.warn('[Poter] 恢复剪贴板失败:', error);
      }
    }
    this.savedClipboardContent = null;
  }

  /**
   * 在剪贴板保护上下文中执行操作
   * 确保无论操作成功与否，剪贴板都会被恢复
   */
  async withClipboardRestoration(action: () => Promise<void>): Promise<void> {
    // 1. 保存当前剪贴板内容
    await this.saveClipboardForRestore();

    try {
      // 2. 执行操作
      await action();
    } finally {
      // 3. 无论成功与否，都尝试恢复剪贴板
      // 给一点缓冲时间，确保之前的粘贴操作（如果有）已经完成读取
      await this.delay(200);
      await this.restoreClipboard();
    }
  }
}
