/**
 * Poter 提示词优化器 - 焦点检测器
 * 
 * 负责检测当前焦点是否在代码编辑器中，实现作用域限制逻辑。
 * 确保优化快捷键只在 AI 对话输入框等非编辑器区域生效。
 */

import * as vscode from 'vscode';

/**
 * 焦点检测器接口
 */
export interface IFocusDetector {
  /**
   * 检测当前焦点是否在代码编辑器中
   * @returns true 表示在编辑器中，false 表示在其他区域
   */
  isInEditor(): boolean;
}

/**
 * 焦点检测器实现
 * 
 * 使用 vscode.window.activeTextEditor 判断焦点位置。
 * 当 activeTextEditor 存在时，表示焦点在代码编辑器中。
 */
export class FocusDetector implements IFocusDetector {
  /**
   * 检测当前焦点是否在代码编辑器中
   * 
   * 实现逻辑：
   * - 如果 vscode.window.activeTextEditor 存在，说明焦点在编辑器中
   * - 如果不存在，说明焦点在其他区域（如 AI 对话输入框、终端等）
   * 
   * @returns true 表示焦点在编辑器中，false 表示在其他区域
   * 
   * Requirements: 10.1, 10.2, 10.3, 10.4
   */
  isInEditor(): boolean {
    // 使用 activeTextEditor 判断焦点位置
    // 当用户在代码编辑器中输入时，activeTextEditor 会有值
    // 当用户在 AI 对话框、终端等其他区域时，activeTextEditor 为 undefined
    return vscode.window.activeTextEditor !== undefined;
  }
}
