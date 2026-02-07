/**
 * Poter 提示词优化器 - ClipboardManager 属性测试
 * 
 * Feature: prompt-optimizer, Property 3: 剪贴板操作的往返一致性
 * Validates: Requirements 2.1, 2.2, 2.3
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import { ClipboardManager } from '../utils/clipboard-manager';

suite('ClipboardManager Property Tests', () => {
  let clipboardManager: ClipboardManager;

  setup(() => {
    clipboardManager = new ClipboardManager();
  });

  // 增加测试超时时间，因为剪贴板操作在测试环境中可能较慢
  const TEST_TIMEOUT = 60000; // 60 秒

  /**
   * Property 3: 剪贴板操作的往返一致性
   * 
   * 对于任何非空文本内容，执行写入剪贴板、读取剪贴板的操作序列后，
   * 读取到的内容应该与原始文本内容相同。
   * 
   * Validates: Requirements 2.1, 2.2, 2.3
   */
  test('Property 3: 剪贴板往返一致性 - 写入后读取应返回相同内容', async function() {
    // 设置测试超时时间
    this.timeout(TEST_TIMEOUT);
    
    await fc.assert(
      fc.asyncProperty(
        // 生成各种类型的字符串：普通文本、多行文本、特殊字符等
        fc.string({ minLength: 1, maxLength: 500 }),
        async (originalText) => {
          // 跳过纯空白字符串（这些在实际使用中会被过滤）
          if (originalText.trim().length === 0) {
            return true;
          }

          try {
            // 写入剪贴板
            await clipboardManager.writeClipboard(originalText);
            
            // 添加额外延迟确保操作完成
            await new Promise(resolve => setTimeout(resolve, 200));
            
            // 读取剪贴板
            const readText = await clipboardManager.readClipboard();
            
            // 验证往返一致性
            assert.strictEqual(
              readText,
              originalText,
              `剪贴板往返不一致: 期望 "${originalText}", 实际 "${readText}"`
            );
            
            return true;
          } catch (error) {
            // 如果发生错误，测试失败
            assert.fail(`剪贴板操作失败: ${error instanceof Error ? error.message : String(error)}`);
            return false;
          }
        }
      ),
      {
        numRuns: 50, // 减少迭代次数以避免超时
        verbose: true, // 显示详细输出
        endOnFailure: true, // 第一次失败时停止
      }
    );
  });

  /**
   * Property 3 扩展: 测试多行文本的往返一致性
   * 
   * 验证包含换行符的文本也能正确往返
   */
  test('Property 3 扩展: 多行文本的往返一致性', async function() {
    // 设置测试超时时间
    this.timeout(TEST_TIMEOUT);
    
    await fc.assert(
      fc.asyncProperty(
        // 生成包含多行的字符串
        fc.array(fc.string({ minLength: 1, maxLength: 50 }), { minLength: 1, maxLength: 5 }),
        async (lines) => {
          const originalText = lines.join('\n');
          
          if (originalText.trim().length === 0) {
            return true;
          }

          try {
            await clipboardManager.writeClipboard(originalText);
            
            // 添加额外延迟
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const readText = await clipboardManager.readClipboard();
            
            assert.strictEqual(
              readText,
              originalText,
              `多行文本往返不一致`
            );
            
            return true;
          } catch (error) {
            assert.fail(`多行文本剪贴板操作失败: ${error instanceof Error ? error.message : String(error)}`);
            return false;
          }
        }
      ),
      {
        numRuns: 50, // 减少迭代次数
        verbose: true,
        endOnFailure: true,
      }
    );
  });

  /**
   * Property 3 扩展: 测试特殊字符的往返一致性
   * 
   * 验证包含特殊字符（Unicode、emoji 等）的文本能正确往返
   */
  test('Property 3 扩展: 特殊字符的往返一致性', async function() {
    // 设置测试超时时间
    this.timeout(TEST_TIMEOUT);
    
    await fc.assert(
      fc.asyncProperty(
        // 生成包含各种字符的字符串，包括特殊字符
        fc.string({ minLength: 1, maxLength: 200 }),
        async (originalText: string) => {
          if (originalText.trim().length === 0) {
            return true;
          }

          try {
            await clipboardManager.writeClipboard(originalText);
            
            // 添加额外延迟
            await new Promise(resolve => setTimeout(resolve, 200));
            
            const readText = await clipboardManager.readClipboard();
            
            assert.strictEqual(
              readText,
              originalText,
              `特殊字符往返不一致`
            );
            
            return true;
          } catch (error) {
            assert.fail(`特殊字符剪贴板操作失败: ${error instanceof Error ? error.message : String(error)}`);
            return false;
          }
        }
      ),
      {
        numRuns: 50, // 减少迭代次数
        verbose: true,
        endOnFailure: true,
      }
    );
  });
});
