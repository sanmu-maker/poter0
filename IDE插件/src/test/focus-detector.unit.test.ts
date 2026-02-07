/**
 * Poter 提示词优化器 - FocusDetector 单元测试
 * 
 * 测试在编辑器中的检测和在非编辑器区域的检测
 * Requirements: 1.2, 10.1
 */

import * as assert from 'assert';
import * as vscode from 'vscode';
import { FocusDetector } from '../utils/focus-detector';

suite('FocusDetector 单元测试', () => {
  let focusDetector: FocusDetector;

  setup(() => {
    focusDetector = new FocusDetector();
  });

  /**
   * 测试在编辑器中的检测
   * 
   * 当有活动的文本编辑器时，isInEditor() 应该返回 true
   * Requirements: 1.2, 10.1
   */
  test('应该在有活动编辑器时返回 true', async () => {
    // 创建一个新的文本文档并打开
    const document = await vscode.workspace.openTextDocument({
      content: '测试内容',
      language: 'plaintext'
    });
    
    // 在编辑器中显示文档
    await vscode.window.showTextDocument(document);
    
    // 等待编辑器激活
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 验证有活动编辑器
    assert.ok(
      vscode.window.activeTextEditor !== undefined,
      '应该有活动的文本编辑器'
    );
    
    // 执行焦点检测
    const isInEditor = focusDetector.isInEditor();
    
    // 验证检测结果
    assert.strictEqual(
      isInEditor,
      true,
      '在编辑器中时应该返回 true'
    );
    
    // 清理：关闭编辑器
    await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
  });

  /**
   * 测试在非编辑器区域的检测
   * 
   * 当没有活动的文本编辑器时，isInEditor() 应该返回 false
   * Requirements: 1.2, 10.1
   */
  test('应该在没有活动编辑器时返回 false', async () => {
    // 关闭所有编辑器
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    
    // 等待编辑器关闭
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 验证没有活动编辑器
    assert.strictEqual(
      vscode.window.activeTextEditor,
      undefined,
      '不应该有活动的文本编辑器'
    );
    
    // 执行焦点检测
    const isInEditor = focusDetector.isInEditor();
    
    // 验证检测结果
    assert.strictEqual(
      isInEditor,
      false,
      '没有活动编辑器时应该返回 false'
    );
  });

  /**
   * 测试多次检测的一致性
   * 
   * 在相同的编辑器状态下，多次调用 isInEditor() 应该返回相同的结果
   * Requirements: 10.1
   */
  test('应该在相同状态下返回一致的结果', async () => {
    // 关闭所有编辑器
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 多次检测
    const result1 = focusDetector.isInEditor();
    const result2 = focusDetector.isInEditor();
    const result3 = focusDetector.isInEditor();
    
    // 验证结果一致
    assert.strictEqual(result1, result2, '第一次和第二次检测结果应该相同');
    assert.strictEqual(result2, result3, '第二次和第三次检测结果应该相同');
    assert.strictEqual(result1, false, '没有活动编辑器时应该返回 false');
  });

  /**
   * 测试编辑器状态变化时的检测
   * 
   * 当编辑器状态从有到无或从无到有时，检测结果应该相应变化
   * Requirements: 10.1
   */
  test('应该正确反映编辑器状态的变化', async () => {
    // 初始状态：关闭所有编辑器
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 检测初始状态
    const initialResult = focusDetector.isInEditor();
    assert.strictEqual(initialResult, false, '初始状态应该没有活动编辑器');
    
    // 打开一个编辑器
    const document = await vscode.workspace.openTextDocument({
      content: '测试内容',
      language: 'plaintext'
    });
    await vscode.window.showTextDocument(document);
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 检测打开编辑器后的状态
    const afterOpenResult = focusDetector.isInEditor();
    assert.strictEqual(afterOpenResult, true, '打开编辑器后应该返回 true');
    
    // 关闭编辑器
    await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 检测关闭编辑器后的状态
    const afterCloseResult = focusDetector.isInEditor();
    assert.strictEqual(afterCloseResult, false, '关闭编辑器后应该返回 false');
  });

  /**
   * 测试多个编辑器打开时的检测
   * 
   * 当有多个编辑器打开时，只要有活动编辑器，就应该返回 true
   * Requirements: 10.1
   */
  test('应该在有多个编辑器时正确检测活动编辑器', async () => {
    // 打开第一个编辑器
    const document1 = await vscode.workspace.openTextDocument({
      content: '第一个文档',
      language: 'plaintext'
    });
    await vscode.window.showTextDocument(document1);
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 检测
    const result1 = focusDetector.isInEditor();
    assert.strictEqual(result1, true, '有活动编辑器时应该返回 true');
    
    // 打开第二个编辑器
    const document2 = await vscode.workspace.openTextDocument({
      content: '第二个文档',
      language: 'plaintext'
    });
    await vscode.window.showTextDocument(document2);
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 检测
    const result2 = focusDetector.isInEditor();
    assert.strictEqual(result2, true, '有多个编辑器时应该返回 true');
    
    // 清理：关闭所有编辑器
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  /**
   * 测试检测方法的性能
   * 
   * isInEditor() 应该是一个快速的操作，不应该有明显的延迟
   * Requirements: 10.1
   */
  test('应该快速执行检测操作', () => {
    const startTime = Date.now();
    
    // 执行 100 次检测
    for (let i = 0; i < 100; i++) {
      focusDetector.isInEditor();
    }
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    // 100 次检测应该在 100ms 内完成
    assert.ok(
      duration < 100,
      `100 次检测耗时 ${duration}ms，应该小于 100ms`
    );
  });
});
