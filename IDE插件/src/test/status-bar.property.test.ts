/**
 * Poter 提示词优化器 - StatusBar 属性测试
 * 
 * Feature: prompt-optimizer, Property 8: 状态栏按钮的状态同步
 * Validates: Requirements 7.3, 7.4, 4.5
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import { StatusBar } from '../ui/status-bar';
import { OptimizationState } from '../types';

suite('StatusBar Property Tests', () => {
  
  /**
   * Property 8: 状态栏按钮的状态同步
   * 
   * 对于任何优化流程状态变化，状态栏按钮的视觉状态（颜色、图标）应该与当前流程状态保持同步：
   * 空闲时为默认状态，进行中时为加载状态。
   * 
   * Validates: Requirements 7.3, 7.4, 4.5
   */
  test('Property 8: 状态栏按钮的状态同步', () => {
    fc.assert(
      fc.property(
        // 生成所有可能的优化状态
        fc.constantFrom(
          OptimizationState.IDLE,
          OptimizationState.SELECTING,
          OptimizationState.COPYING,
          OptimizationState.BUILDING_PROMPT,
          OptimizationState.CALLING_API,
          OptimizationState.PARSING_RESPONSE,
          OptimizationState.PASTING,
          OptimizationState.COMPLETED,
          OptimizationState.CANCELLED,
          OptimizationState.ERROR
        ),
        (state) => {
          // 创建状态栏实例
          const statusBar = new StatusBar();
          
          try {
            // 更新状态
            statusBar.updateState(state);
            
            // 验证状态同步
            // 通过反射访问私有属性来验证状态
            const isLoading = (statusBar as any).isLoading;
            
            // 定义哪些状态应该显示加载状态
            const loadingStates = [
              OptimizationState.SELECTING,
              OptimizationState.COPYING,
              OptimizationState.BUILDING_PROMPT,
              OptimizationState.CALLING_API,
              OptimizationState.PARSING_RESPONSE,
              OptimizationState.PASTING
            ];
            
            // 定义哪些状态应该显示默认状态
            const idleStates = [
              OptimizationState.IDLE,
              OptimizationState.COMPLETED,
              OptimizationState.CANCELLED,
              OptimizationState.ERROR
            ];
            
            // 验证状态同步的正确性
            if (loadingStates.includes(state)) {
              assert.strictEqual(
                isLoading,
                true,
                `状态 ${state} 应该显示加载状态`
              );
            } else if (idleStates.includes(state)) {
              assert.strictEqual(
                isLoading,
                false,
                `状态 ${state} 应该显示默认状态`
              );
            }
            
            // 验证按钮命令的正确性
            const statusBarItem = (statusBar as any).statusBarItem;
            if (isLoading) {
              assert.strictEqual(
                statusBarItem.command,
                'poter.cancel',
                '加载状态下应该绑定取消命令'
              );
            } else {
              assert.strictEqual(
                statusBarItem.command,
                'poter.openTemplateManager',
                '默认状态下应该绑定打开配置命令'
              );
            }
            
          } finally {
            // 清理资源
            statusBar.dispose();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
  
  /**
   * Property: 状态转换的幂等性
   * 
   * 对于任何状态，多次设置相同状态应该产生相同的结果
   */
  test('Property: 状态转换的幂等性', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          OptimizationState.IDLE,
          OptimizationState.CALLING_API,
          OptimizationState.COMPLETED,
          OptimizationState.ERROR
        ),
        fc.integer({ min: 2, max: 5 }), // 重复次数
        (state, repeatCount) => {
          const statusBar = new StatusBar();
          
          try {
            // 多次设置相同状态
            for (let i = 0; i < repeatCount; i++) {
              statusBar.updateState(state);
            }
            
            // 获取最终状态
            const finalIsLoading = (statusBar as any).isLoading;
            const finalCommand = (statusBar as any).statusBarItem.command;
            
            // 再次设置相同状态
            statusBar.updateState(state);
            
            // 验证状态没有改变
            const afterIsLoading = (statusBar as any).isLoading;
            const afterCommand = (statusBar as any).statusBarItem.command;
            
            assert.strictEqual(
              afterIsLoading,
              finalIsLoading,
              '多次设置相同状态应该保持幂等性'
            );
            
            assert.strictEqual(
              afterCommand,
              finalCommand,
              '命令绑定应该保持幂等性'
            );
            
          } finally {
            statusBar.dispose();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
  
  /**
   * Property: 状态转换序列的正确性
   * 
   * 对于任何状态转换序列，最终状态应该只取决于最后一个状态
   */
  test('Property: 状态转换序列的正确性', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.constantFrom(
            OptimizationState.IDLE,
            OptimizationState.SELECTING,
            OptimizationState.CALLING_API,
            OptimizationState.COMPLETED,
            OptimizationState.ERROR
          ),
          { minLength: 1, maxLength: 10 }
        ),
        (stateSequence) => {
          const statusBar = new StatusBar();
          
          try {
            // 依次应用所有状态
            for (const state of stateSequence) {
              statusBar.updateState(state);
            }
            
            // 获取最终状态
            const finalIsLoading = (statusBar as any).isLoading;
            
            // 创建新的状态栏，只应用最后一个状态
            const statusBar2 = new StatusBar();
            try {
              const lastState = stateSequence[stateSequence.length - 1];
              statusBar2.updateState(lastState);
              
              const expectedIsLoading = (statusBar2 as any).isLoading;
              
              // 验证最终状态相同
              assert.strictEqual(
                finalIsLoading,
                expectedIsLoading,
                '状态转换序列的最终状态应该只取决于最后一个状态'
              );
              
            } finally {
              statusBar2.dispose();
            }
            
          } finally {
            statusBar.dispose();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
  
});
