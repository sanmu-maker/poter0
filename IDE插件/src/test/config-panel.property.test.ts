/**
 * Poter 提示词优化器 - ConfigPanel 属性测试
 * Feature: prompt-optimizer, Property 15: 配置面板的 UI 约束
 * Validates: Requirements 8.6
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import { ConfigPanel } from '../ui/config-panel';

suite('ConfigPanel Property Tests', () => {
  
  /**
   * Property 15: 配置面板的 UI 约束
   * 对于任何渲染的配置面板 HTML 内容，内容中不应该包含任何 emoji 表情符号
   * （Unicode 范围 U+1F300 到 U+1F9FF）
   */
  test('Property 15: 配置面板的 UI 约束 - HTML 内容不包含 emoji', () => {
    fc.assert(
      fc.property(
        fc.record({
          // 生成可能包含 emoji 的测试数据
          hasEmoji: fc.boolean()
        }),
        (_data) => {
          // 创建 ConfigPanel 实例（不需要实际的 context）
          const panel = new ConfigPanel(null as any);
          
          // 通过反射获取私有方法 getHtmlContent
          const getHtmlContent = (panel as any).getHtmlContent.bind(panel);
          const htmlContent = getHtmlContent();
          
          // 验证 HTML 内容不包含 emoji 表情符号
          // Emoji 主要在以下 Unicode 范围：
          // U+1F300-U+1F9FF (各种符号和象形文字)
          // U+2600-U+26FF (杂项符号)
          // U+2700-U+27BF (装饰符号)
          // U+1F600-U+1F64F (表情符号)
          // U+1F680-U+1F6FF (交通和地图符号)
          const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/u;
          
          assert.strictEqual(
            emojiRegex.test(htmlContent),
            false,
            'HTML 内容不应包含 emoji 表情符号'
          );
          
          // 额外验证：检查常见的 emoji 字符
          const commonEmojis = ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', 
                               '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩',
                               '✅', '❌', '⚠️', '📝', '🔧', '⚙️', '💾', '📁'];
          
          for (const emoji of commonEmojis) {
            assert.strictEqual(
              htmlContent.includes(emoji),
              false,
              `HTML 内容不应包含 emoji: ${emoji}`
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });
  
  /**
   * 额外的属性测试：验证 HTML 结构的完整性
   */
  test('Property: HTML 内容包含所有必需的表单字段', () => {
    fc.assert(
      fc.property(
        fc.constant(true),
        () => {
          const panel = new ConfigPanel(null as any);
          const getHtmlContent = (panel as any).getHtmlContent.bind(panel);
          const htmlContent = getHtmlContent();
          
          // 验证包含所有必需的表单字段
          const requiredFields = [
            'apiUrl',
            'apiKey',
            'apiModel',
            'apiTimeout',
            'systemPrompt',
            'userTuningPrompt',
            'maxDepth',
            'maxFiles',
            'excludePatterns'
          ];
          
          for (const field of requiredFields) {
            assert.ok(
              htmlContent.includes(`id="${field}"`),
              `HTML 应包含字段: ${field}`
            );
          }
          
          // 验证包含必需的按钮
          assert.ok(htmlContent.includes('id="saveButton"'), 'HTML 应包含保存按钮');
          assert.ok(htmlContent.includes('id="testButton"'), 'HTML 应包含测试连接按钮');
        }
      ),
      { numRuns: 100 }
    );
  });
  
  /**
   * 额外的属性测试：验证 HTML 内容的安全性
   */
  test('Property: HTML 内容不包含潜在的安全风险', () => {
    fc.assert(
      fc.property(
        fc.constant(true),
        () => {
          const panel = new ConfigPanel(null as any);
          const getHtmlContent = (panel as any).getHtmlContent.bind(panel);
          const htmlContent = getHtmlContent();
          
          // 验证不包含内联事件处理器（除了在 script 标签内的）
          const scriptTagStart = htmlContent.indexOf('<script>');
          const scriptTagEnd = htmlContent.lastIndexOf('</script>');
          const htmlWithoutScript = htmlContent.substring(0, scriptTagStart) + 
                                   htmlContent.substring(scriptTagEnd + 9);
          
          // 检查常见的内联事件处理器
          const inlineEventHandlers = [
            'onclick=',
            'onload=',
            'onerror=',
            'onmouseover=',
            'onfocus='
          ];
          
          for (const handler of inlineEventHandlers) {
            assert.strictEqual(
              htmlWithoutScript.toLowerCase().includes(handler),
              false,
              `HTML 不应在标签中包含内联事件处理器: ${handler}`
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

