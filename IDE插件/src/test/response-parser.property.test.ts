/**
 * Poter 提示词优化器 - ResponseParser 属性测试
 * 
 * Feature: prompt-optimizer
 * Property 7: 思考标签的完整移除
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import { ResponseParser } from '../utils/response-parser';
import { ParsingError } from '../utils/errors';

suite('ResponseParser Property Tests', () => {
  
  // Feature: prompt-optimizer, Property 7: 思考标签的完整移除
  test('property: complete removal of think tags', () => {
    fc.assert(
      fc.property(
        fc.record({
          beforeThink: fc.string({ maxLength: 200 }),
          thinkContent: fc.string({ minLength: 1, maxLength: 200 }),
          afterThink: fc.string({ maxLength: 200 }),
          tagType: fc.constantFrom('think', 'thinking', 'thought')
        }),
        (data) => {
          const parser = new ResponseParser();
          
          // 构建包含思考标签的响应
          const response = `${data.beforeThink}<${data.tagType}>${data.thinkContent}</${data.tagType}>${data.afterThink}`;
          
          // 如果整个响应只包含思考标签且前后都是空白，解析会抛出错误
          const trimmedBefore = data.beforeThink.trim();
          const trimmedAfter = data.afterThink.trim();
          
          if (trimmedBefore.length === 0 && trimmedAfter.length === 0) {
            // 这种情况下应该抛出 ParsingError
            assert.throws(
              () => parser.parseResponse(response),
              ParsingError,
              '当只有思考标签时应该抛出 ParsingError'
            );
            return;
          }
          
          const parsed = parser.parseResponse(response);
          
          // 验证思考标签及其内容被完全移除
          assert.ok(!parsed.includes(`<${data.tagType}>`), `不应该包含开始标签 <${data.tagType}>`);
          assert.ok(!parsed.includes(`</${data.tagType}>`), `不应该包含结束标签 </${data.tagType}>`);
          assert.ok(!parsed.includes(data.thinkContent), '不应该包含思考内容');
          
          // 验证保留了标签外的内容
          if (trimmedBefore.length > 0) {
            assert.ok(parsed.includes(trimmedBefore), '应该保留标签前的内容');
          }
          if (trimmedAfter.length > 0) {
            assert.ok(parsed.includes(trimmedAfter), '应该保留标签后的内容');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
  
  // 额外属性测试：多个思考标签的移除
  test('property: removal of multiple think tags', () => {
    fc.assert(
      fc.property(
        fc.record({
          content1: fc.string({ minLength: 1, maxLength: 100 }),
          think1: fc.string({ minLength: 1, maxLength: 100 }),
          content2: fc.string({ minLength: 1, maxLength: 100 }),
          think2: fc.string({ minLength: 1, maxLength: 100 }),
          content3: fc.string({ minLength: 1, maxLength: 100 }),
          tagType1: fc.constantFrom('think', 'thinking', 'thought'),
          tagType2: fc.constantFrom('think', 'thinking', 'thought')
        }),
        (data) => {
          const parser = new ResponseParser();
          
          // 构建包含多个思考标签的响应
          const response = `${data.content1}<${data.tagType1}>${data.think1}</${data.tagType1}>${data.content2}<${data.tagType2}>${data.think2}</${data.tagType2}>${data.content3}`;
          
          // 检查是否所有内容都是空白字符
          const allWhitespace = data.content1.trim().length === 0 && 
                                data.content2.trim().length === 0 && 
                                data.content3.trim().length === 0;
          
          if (allWhitespace) {
            // 这种情况下应该抛出 ParsingError
            assert.throws(
              () => parser.parseResponse(response),
              ParsingError,
              '当所有内容都是空白字符时应该抛出 ParsingError'
            );
            return;
          }
          
          const parsed = parser.parseResponse(response);
          
          // 验证所有思考标签都被移除
          assert.ok(!parsed.includes(`<${data.tagType1}>`), '不应该包含第一个开始标签');
          assert.ok(!parsed.includes(`</${data.tagType1}>`), '不应该包含第一个结束标签');
          assert.ok(!parsed.includes(`<${data.tagType2}>`), '不应该包含第二个开始标签');
          assert.ok(!parsed.includes(`</${data.tagType2}>`), '不应该包含第二个结束标签');
          
          // 只检查非空白的思考内容
          if (data.think1.trim().length > 0) {
            assert.ok(!parsed.includes(data.think1.trim()), '不应该包含第一个思考内容');
          }
          if (data.think2.trim().length > 0) {
            assert.ok(!parsed.includes(data.think2.trim()), '不应该包含第二个思考内容');
          }
          
          // 验证保留了所有非空白的正文内容
          if (data.content1.trim().length > 0) {
            assert.ok(parsed.includes(data.content1.trim()), '应该保留第一段内容');
          }
          if (data.content2.trim().length > 0) {
            assert.ok(parsed.includes(data.content2.trim()), '应该保留第二段内容');
          }
          if (data.content3.trim().length > 0) {
            assert.ok(parsed.includes(data.content3.trim()), '应该保留第三段内容');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
  
  // 额外属性测试：无标签响应的处理
  test('property: handling responses without tags', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 500 }).filter(s => {
          // 过滤掉包含思考标签的字符串和纯空白字符串
          const hasTags = s.includes('<think>') || 
                         s.includes('</think>') || 
                         s.includes('<thinking>') || 
                         s.includes('</thinking>') || 
                         s.includes('<thought>') || 
                         s.includes('</thought>');
          const isWhitespace = s.trim().length === 0;
          return !hasTags && !isWhitespace;
        }),
        (response) => {
          const parser = new ResponseParser();
          
          const parsed = parser.parseResponse(response);
          
          // 验证内容基本保持不变（除了空白字符清理）
          const trimmedResponse = response.trim().replace(/\n{3,}/g, '\n\n');
          assert.strictEqual(parsed, trimmedResponse, '无标签的响应应该基本保持不变');
        }
      ),
      { numRuns: 100 }
    );
  });
  
  // 额外属性测试：嵌套标签的处理
  test('property: handling nested tags', () => {
    fc.assert(
      fc.property(
        fc.record({
          outerContent: fc.string({ minLength: 1, maxLength: 100 }),
          outerThink: fc.string({ minLength: 1, maxLength: 50 }),
          innerThink: fc.string({ minLength: 1, maxLength: 50 }),
          afterContent: fc.string({ minLength: 1, maxLength: 100 })
        }),
        (data) => {
          const parser = new ResponseParser();
          
          // 构建嵌套标签的响应
          const response = `${data.outerContent}<think>${data.outerThink}<thinking>${data.innerThink}</thinking></think>${data.afterContent}`;
          
          // 检查是否所有内容都是空白字符
          const allWhitespace = data.outerContent.trim().length === 0 && 
                                data.afterContent.trim().length === 0;
          
          if (allWhitespace) {
            // 这种情况下应该抛出 ParsingError
            assert.throws(
              () => parser.parseResponse(response),
              ParsingError,
              '当所有内容都是空白字符时应该抛出 ParsingError'
            );
            return;
          }
          
          const parsed = parser.parseResponse(response);
          
          // 验证所有标签都被移除
          assert.ok(!parsed.includes('<think>'), '不应该包含外层开始标签');
          assert.ok(!parsed.includes('</think>'), '不应该包含外层结束标签');
          assert.ok(!parsed.includes('<thinking>'), '不应该包含内层开始标签');
          assert.ok(!parsed.includes('</thinking>'), '不应该包含内层结束标签');
          
          // 只检查非空白的思考内容
          if (data.outerThink.trim().length > 0) {
            assert.ok(!parsed.includes(data.outerThink.trim()), '不应该包含外层思考内容');
          }
          if (data.innerThink.trim().length > 0) {
            assert.ok(!parsed.includes(data.innerThink.trim()), '不应该包含内层思考内容');
          }
          
          // 验证保留了非空白的正文内容
          if (data.outerContent.trim().length > 0) {
            assert.ok(parsed.includes(data.outerContent.trim()), '应该保留标签前的内容');
          }
          if (data.afterContent.trim().length > 0) {
            assert.ok(parsed.includes(data.afterContent.trim()), '应该保留标签后的内容');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

