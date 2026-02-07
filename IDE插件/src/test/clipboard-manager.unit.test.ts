/**
 * Poter 提示词优化器 - ClipboardManager 单元测试
 * 
 * 测试空剪贴板处理和剪贴板访问失败的错误处理
 * Requirements: 2.4, 11.2
 */

import * as assert from 'assert';
import * as vscode from 'vscode';
import { ClipboardManager } from '../utils/clipboard-manager';
import { ClipboardError } from '../utils/errors';

suite('ClipboardManager 单元测试', () => {
  let clipboardManager: ClipboardManager;

  setup(() => {
    clipboardManager = new ClipboardManager();
  });

  /**
   * 测试空剪贴板处理
   * Requirements: 2.4
   */
  test('应该在剪贴板为空时抛出 ClipboardError', async () => {
    // 清空剪贴板
    await vscode.env.clipboard.writeText('');
    
    try {
      await clipboardManager.readClipboard();
      assert.fail('应该抛出 ClipboardError');
    } catch (error) {
      assert.ok(error instanceof ClipboardError, '应该是 ClipboardError 类型');
      assert.ok(
        error.message.includes('剪贴板内容为空'),
        '错误消息应该包含"剪贴板内容为空"'
      );
    }
  });

  /**
   * 测试纯空白字符串的处理
   * Requirements: 2.4
   */
  test('应该在剪贴板只包含空白字符时抛出 ClipboardError', async () => {
    // 写入纯空白字符串
    await vscode.env.clipboard.writeText('   \n\t  ');
    
    try {
      await clipboardManager.readClipboard();
      assert.fail('应该抛出 ClipboardError');
    } catch (error) {
      assert.ok(error instanceof ClipboardError, '应该是 ClipboardError 类型');
      assert.ok(
        error.message.includes('剪贴板内容为空'),
        '错误消息应该包含"剪贴板内容为空"'
      );
    }
  });

  /**
   * 测试写入空内容
   * Requirements: 11.2
   */
  test('应该在尝试写入空字符串时抛出 ClipboardError', async () => {
    try {
      await clipboardManager.writeClipboard('');
      assert.fail('应该抛出 ClipboardError');
    } catch (error) {
      assert.ok(error instanceof ClipboardError, '应该是 ClipboardError 类型');
      assert.ok(
        error.message.includes('写入内容不能为空'),
        '错误消息应该包含"写入内容不能为空"'
      );
    }
  });

  /**
   * 测试原始内容的保存和恢复
   * Requirements: 6.4
   */
  test('应该正确保存和恢复原始内容', () => {
    const originalContent1 = '第一次的原始内容';
    const originalContent2 = '第二次的原始内容';
    
    // 保存两次内容
    clipboardManager.saveOriginalContent(originalContent1);
    clipboardManager.saveOriginalContent(originalContent2);
    
    // 应该按照后进先出（栈）的顺序恢复
    const restored2 = clipboardManager.getOriginalContent();
    assert.strictEqual(restored2, originalContent2, '应该先恢复第二次保存的内容');
    
    const restored1 = clipboardManager.getOriginalContent();
    assert.strictEqual(restored1, originalContent1, '应该后恢复第一次保存的内容');
    
    // 栈已空，应该返回 null
    const empty = clipboardManager.getOriginalContent();
    assert.strictEqual(empty, null, '栈为空时应该返回 null');
  });

  /**
   * 测试空栈时获取原始内容
   * Requirements: 6.4
   */
  test('应该在没有保存内容时返回 null', () => {
    const result = clipboardManager.getOriginalContent();
    assert.strictEqual(result, null, '空栈应该返回 null');
  });

  /**
   * 测试成功的剪贴板读写操作
   * Requirements: 2.1, 2.2, 2.3
   */
  test('应该成功读写有效的剪贴板内容', async () => {
    const testContent = '这是测试内容';
    
    // 写入
    await clipboardManager.writeClipboard(testContent);
    
    // 读取
    const readContent = await clipboardManager.readClipboard();
    
    assert.strictEqual(readContent, testContent, '读取的内容应该与写入的内容相同');
  });

  /**
   * 测试多行文本的处理
   * Requirements: 2.1, 2.2, 2.3
   */
  test('应该正确处理多行文本', async () => {
    const multilineContent = '第一行\n第二行\n第三行';
    
    await clipboardManager.writeClipboard(multilineContent);
    const readContent = await clipboardManager.readClipboard();
    
    assert.strictEqual(readContent, multilineContent, '应该保持多行文本的格式');
  });

  /**
   * 测试包含特殊字符的文本
   * Requirements: 2.1, 2.2, 2.3
   */
  test('应该正确处理包含特殊字符的文本', async () => {
    const specialContent = '特殊字符: @#$%^&*()_+-=[]{}|;:\'",.<>?/\\';
    
    await clipboardManager.writeClipboard(specialContent);
    const readContent = await clipboardManager.readClipboard();
    
    assert.strictEqual(readContent, specialContent, '应该保持特殊字符不变');
  });
});
