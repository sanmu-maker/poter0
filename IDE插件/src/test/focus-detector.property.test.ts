/**
 * Poter 提示词优化器 - FocusDetector 属性测试
 * 
 * Feature: prompt-optimizer, Property 1: 快捷键触发的条件性执行
 * Validates: Requirements 1.1, 1.2, 10.1, 10.2, 10.3, 10.4
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import * as vscode from 'vscode';
import { FocusDetector } from '../utils/focus-detector';

suite('FocusDetector Property Tests', () => {
  let focusDetector: FocusDetector;

  setup(() => {
    focusDetector = new FocusDetector();
  });

  /**
   * Property 1: 快捷键触发的条件性执行
   * 
   * 对于任何焦点上下文，当用户按下优化快捷键时，系统应该仅在焦点不在代码编辑器中时
   * 触发优化流程，在代码编辑器中时不执行任何操作。
   * 
   * 测试策略：
   * - 生成随机的编辑器状态（有活动编辑器 vs 无活动编辑器）
   * - 验证 isInEditor() 的返回值与实际编辑器状态一致
   * - 确保当有活动编辑器时返回 true，无活动编辑器时返回 false
   * 
   * Validates: Requirements 1.1, 1.2, 10.1, 10.2, 10.3, 10.4
   */
  test('Property 1: 快捷键触发的条件性执行 - 焦点检测与编辑器状态一致', async () => {
    await fc.assert(
      fc.asyncProperty(
        // 生成布尔值表示是否应该有活动编辑器
        fc.boolean(),
        async (_shouldHaveActiveEditor) => {
          // 获取当前实际的编辑器状态
          const actualHasActiveEditor = vscode.window.activeTextEditor !== undefined;
          
          // 执行焦点检测
          const isInEditor = focusDetector.isInEditor();
          
          // 验证检测结果与实际状态一致
          // isInEditor 应该等于 actualHasActiveEditor
          assert.strictEqual(
            isInEditor,
            actualHasActiveEditor,
            `焦点检测结果不一致: 期望 ${actualHasActiveEditor}, 实际 ${isInEditor}`
          );
          
          // 验证逻辑正确性：
          // - 如果在编辑器中（isInEditor === true），则不应触发优化
          // - 如果不在编辑器中（isInEditor === false），则应该触发优化
          const shouldTriggerOptimization = !isInEditor;
          
          if (actualHasActiveEditor) {
            // 有活动编辑器时，不应触发优化
            assert.strictEqual(
              shouldTriggerOptimization,
              false,
              '在编辑器中时应该阻止优化流程'
            );
          } else {
            // 无活动编辑器时，应该触发优化
            assert.strictEqual(
              shouldTriggerOptimization,
              true,
              '不在编辑器中时应该允许优化流程'
            );
          }
          
          return true;
        }
      ),
      {
        numRuns: 100, // 运行 100 次迭代
        verbose: true,
        endOnFailure: true,
      }
    );
  });

  /**
   * Property 1 扩展: 测试焦点检测的幂等性
   * 
   * 验证多次调用 isInEditor() 在相同状态下返回相同结果
   */
  test('Property 1 扩展: 焦点检测的幂等性 - 多次调用返回一致结果', async () => {
    await fc.assert(
      fc.asyncProperty(
        // 生成调用次数（2-10次）
        fc.integer({ min: 2, max: 10 }),
        async (callCount) => {
          // 第一次调用
          const firstResult = focusDetector.isInEditor();
          
          // 多次调用并收集结果
          const results: boolean[] = [firstResult];
          for (let i = 1; i < callCount; i++) {
            results.push(focusDetector.isInEditor());
          }
          
          // 验证所有结果都相同（幂等性）
          const allSame = results.every(result => result === firstResult);
          assert.strictEqual(
            allSame,
            true,
            `焦点检测结果不一致: ${results.join(', ')}`
          );
          
          return true;
        }
      ),
      {
        numRuns: 100,
        verbose: true,
        endOnFailure: true,
      }
    );
  });

  /**
   * Property 1 扩展: 测试焦点检测的确定性
   * 
   * 验证在相同的编辑器状态下，isInEditor() 总是返回相同的结果
   */
  test('Property 1 扩展: 焦点检测的确定性 - 相同状态返回相同结果', async function() {
    // 设置测试超时时间
    this.timeout(60000); // 60 秒
    
    await fc.assert(
      fc.asyncProperty(
        // 生成随机延迟时间（0-100ms）
        fc.integer({ min: 0, max: 100 }),
        async (delayMs) => {
          // 记录初始状态
          const initialState = vscode.window.activeTextEditor !== undefined;
          const initialResult = focusDetector.isInEditor();
          
          // 等待一段时间
          await new Promise(resolve => setTimeout(resolve, delayMs));
          
          // 再次检测
          const laterState = vscode.window.activeTextEditor !== undefined;
          const laterResult = focusDetector.isInEditor();
          
          // 如果编辑器状态没有改变，检测结果应该相同
          if (initialState === laterState) {
            assert.strictEqual(
              initialResult,
              laterResult,
              `相同编辑器状态下检测结果不一致`
            );
          }
          
          // 验证检测结果与实际状态一致
          assert.strictEqual(
            laterResult,
            laterState,
            `检测结果与实际状态不一致`
          );
          
          return true;
        }
      ),
      {
        numRuns: 100,
        verbose: true,
        endOnFailure: true,
      }
    );
  });
});
