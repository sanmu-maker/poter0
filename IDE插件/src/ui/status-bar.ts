/**
 * Poter 提示词优化器 - 状态栏按钮管理
 */

import * as vscode from 'vscode';
import { OptimizationState } from '../types';

/**
 * 状态栏按钮接口
 */
export interface IStatusBar {
  /**
   * 显示状态栏按钮
   */
  show(): void;

  /**
   * 隐藏状态栏按钮
   */
  hide(): void;

  /**
   * 设置加载状态
   * @param loading 是否处于加载状态
   */
  setLoading(loading: boolean): void;

  /**
   * 注册点击事件处理器
   * @param callback 点击回调函数
   */
  onClick(callback: () => void): void;

  /**
   * 根据优化状态更新按钮状态
   * @param state 优化流程状态
   */
  updateState(state: OptimizationState): void;

  /**
   * 释放资源
   */
  dispose(): void;
}

/**
 * 状态栏按钮实现
 */
export class StatusBar implements IStatusBar {
  private poterButton: vscode.StatusBarItem;
  private optimizeButton: vscode.StatusBarItem;
  // @ts-ignore - 用于未来扩展
  private clickCallback?: () => void;
  // @ts-ignore - 用于测试访问，通过反射读取
  private isLoading: boolean = false;

  constructor() {
    // 创建 "poter" 按钮（打开模板管理）
    this.poterButton = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      100
    );
    this.poterButton.text = 'poter';
    this.poterButton.tooltip = 'Poter: 打开模板管理';
    this.poterButton.command = 'poter.openTemplateManager';
    this.poterButton.show();

    // 创建优化按钮（星芒图标）
    this.optimizeButton = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      99
    );
    this.setOptimizeButtonState(false);
    this.optimizeButton.show();
  }

  /**
   * 设置优化按钮状态
   * @param running 是否正在运行
   */
  private setOptimizeButtonState(running: boolean): void {
    if (running) {
      // 运行中状态：显示加载动画
      this.optimizeButton.text = '$(sync~spin) 优化中...';
      this.optimizeButton.tooltip = 'Poter: 点击停止优化';
      this.optimizeButton.command = 'poter.cancel';
      this.optimizeButton.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    } else {
      // 空闲状态：显示星芒图标
      this.optimizeButton.text = '$(sparkle)';
      this.optimizeButton.tooltip = 'Poter: 点击开始优化 (Ctrl+Alt+P)';
      this.optimizeButton.command = 'poter.optimize';
      this.optimizeButton.backgroundColor = undefined;
    }
  }

  /**
   * 显示状态栏按钮
   */
  show(): void {
    this.poterButton.show();
    this.optimizeButton.show();
  }

  /**
   * 隐藏状态栏按钮
   */
  hide(): void {
    this.poterButton.hide();
    this.optimizeButton.hide();
  }

  /**
   * 设置加载状态
   * @param loading 是否处于加载状态
   */
  setLoading(loading: boolean): void {
    this.isLoading = loading;
    this.setOptimizeButtonState(loading);
  }

  /**
   * 注册点击事件处理器
   * @param callback 点击回调函数
   */
  onClick(callback: () => void): void {
    this.clickCallback = callback;
  }

  /**
   * 根据优化状态更新按钮状态
   * @param state 优化流程状态
   */
  updateState(state: OptimizationState): void {
    switch (state) {
      case OptimizationState.IDLE:
      case OptimizationState.COMPLETED:
      case OptimizationState.CANCELLED:
      case OptimizationState.ERROR:
        // 空闲、完成、取消、错误状态 - 显示默认状态
        this.setLoading(false);
        break;

      case OptimizationState.SELECTING:
      case OptimizationState.COPYING:
      case OptimizationState.BUILDING_PROMPT:
      case OptimizationState.CALLING_API:
      case OptimizationState.PARSING_RESPONSE:
      case OptimizationState.PASTING:
        // 进行中的状态 - 显示加载状态
        this.setLoading(true);
        break;

      default:
        // 未知状态，保持当前状态
        break;
    }
  }

  /**
   * 释放资源
   */
  dispose(): void {
    this.poterButton.dispose();
    this.optimizeButton.dispose();
  }
}
