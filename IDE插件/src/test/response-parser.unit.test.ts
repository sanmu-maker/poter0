/**
 * Poter 提示词优化器 - ResponseParser 单元测试
 * 
 * 测试不同类型的思考标签、嵌套标签和空响应处理
 */

import * as assert from 'assert';
import { ResponseParser } from '../utils/response-parser';
import { ParsingError } from '../utils/errors';

suite('ResponseParser 单元测试', () => {
  let parser: ResponseParser;

  setup(() => {
    parser = new ResponseParser();
  });

  // 测试不同类型的思考标签
  suite('不同类型的思考标签', () => {
    test('应该正确移除 <think> 标签', () => {
      const response = '这是前面的内容<think>这是思考过程</think>这是后面的内容';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('<think>'), '不应该包含开始标签');
      assert.ok(!result.includes('</think>'), '不应该包含结束标签');
      assert.ok(!result.includes('这是思考过程'), '不应该包含思考内容');
      assert.ok(result.includes('这是前面的内容'), '应该包含前面的内容');
      assert.ok(result.includes('这是后面的内容'), '应该包含后面的内容');
    });

    test('应该正确移除 <thinking> 标签', () => {
      const response = '开始内容<thinking>思考中...</thinking>结束内容';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('<thinking>'), '不应该包含开始标签');
      assert.ok(!result.includes('</thinking>'), '不应该包含结束标签');
      assert.ok(!result.includes('思考中...'), '不应该包含思考内容');
      assert.ok(result.includes('开始内容'), '应该包含开始内容');
      assert.ok(result.includes('结束内容'), '应该包含结束内容');
    });

    test('应该正确移除 <thought> 标签', () => {
      const response = 'A<thought>B</thought>C';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('<thought>'), '不应该包含开始标签');
      assert.ok(!result.includes('</thought>'), '不应该包含结束标签');
      assert.ok(!result.includes('B'), '不应该包含思考内容');
      // 清理空白后，A 和 C 之间没有换行符
      assert.strictEqual(result, 'AC', '应该只包含 A 和 C');
    });

    test('应该正确处理大小写混合的标签', () => {
      const response = '内容1<Think>思考</Think>内容2';
      const result = parser.parseResponse(response);
      
      // 注意：正则表达式使用 /gi 标志，应该能匹配大小写
      assert.ok(!result.includes('<Think>'), '不应该包含开始标签');
      assert.ok(!result.includes('</Think>'), '不应该包含结束标签');
      assert.ok(!result.includes('思考'), '不应该包含思考内容');
    });

    test('应该正确处理多行思考标签', () => {
      const response = `前面的内容
<think>
第一行思考
第二行思考
第三行思考
</think>
后面的内容`;
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('<think>'), '不应该包含开始标签');
      assert.ok(!result.includes('</think>'), '不应该包含结束标签');
      assert.ok(!result.includes('第一行思考'), '不应该包含思考内容');
      assert.ok(!result.includes('第二行思考'), '不应该包含思考内容');
      assert.ok(!result.includes('第三行思考'), '不应该包含思考内容');
      assert.ok(result.includes('前面的内容'), '应该包含前面的内容');
      assert.ok(result.includes('后面的内容'), '应该包含后面的内容');
    });
  });

  // 测试嵌套标签
  suite('嵌套标签处理', () => {
    test('应该正确处理简单嵌套标签', () => {
      const response = '外部内容<think>外层思考<thinking>内层思考</thinking>继续外层</think>结束内容';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('<think>'), '不应该包含外层开始标签');
      assert.ok(!result.includes('</think>'), '不应该包含外层结束标签');
      assert.ok(!result.includes('<thinking>'), '不应该包含内层开始标签');
      assert.ok(!result.includes('</thinking>'), '不应该包含内层结束标签');
      assert.ok(!result.includes('外层思考'), '不应该包含外层思考内容');
      assert.ok(!result.includes('内层思考'), '不应该包含内层思考内容');
      assert.ok(!result.includes('继续外层'), '不应该包含外层后续内容');
      assert.ok(result.includes('外部内容'), '应该包含外部内容');
      assert.ok(result.includes('结束内容'), '应该包含结束内容');
    });

    test('应该正确处理多层嵌套标签', () => {
      const response = 'A<think>B<thinking>C<thought>D</thought>E</thinking>F</think>G';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('B'), '不应该包含 B');
      assert.ok(!result.includes('C'), '不应该包含 C');
      assert.ok(!result.includes('D'), '不应该包含 D');
      assert.ok(!result.includes('E'), '不应该包含 E');
      assert.ok(!result.includes('F'), '不应该包含 F');
      assert.ok(result.includes('A'), '应该包含 A');
      assert.ok(result.includes('G'), '应该包含 G');
    });

    test('应该正确处理相邻的嵌套标签', () => {
      const response = '开始<think>思考1<thinking>嵌套1</thinking></think><think>思考2<thinking>嵌套2</thinking></think>结束';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('思考1'), '不应该包含思考1');
      assert.ok(!result.includes('嵌套1'), '不应该包含嵌套1');
      assert.ok(!result.includes('思考2'), '不应该包含思考2');
      assert.ok(!result.includes('嵌套2'), '不应该包含嵌套2');
      assert.ok(result.includes('开始'), '应该包含开始');
      assert.ok(result.includes('结束'), '应该包含结束');
    });
  });

  // 测试空响应处理
  suite('空响应处理', () => {
    test('应该在响应为空字符串时抛出 ParsingError', () => {
      assert.throws(
        () => parser.parseResponse(''),
        ParsingError,
        '应该抛出 ParsingError'
      );
    });

    test('应该在响应只包含空白字符时抛出 ParsingError', () => {
      assert.throws(
        () => parser.parseResponse('   \n\t  '),
        ParsingError,
        '应该抛出 ParsingError'
      );
    });

    test('应该在解析后内容为空时抛出 ParsingError', () => {
      const response = '<think>只有思考内容</think>';
      assert.throws(
        () => parser.parseResponse(response),
        ParsingError,
        '应该抛出 ParsingError'
      );
    });

    test('应该在解析后只剩空白字符时抛出 ParsingError', () => {
      const response = '  <think>思考</think>  \n  ';
      assert.throws(
        () => parser.parseResponse(response),
        ParsingError,
        '应该抛出 ParsingError'
      );
    });

    test('ParsingError 应该包含原始响应内容', () => {
      const response = '<think>只有思考</think>';
      try {
        parser.parseResponse(response);
        assert.fail('应该抛出错误');
      } catch (error) {
        assert.ok(error instanceof ParsingError, '应该是 ParsingError');
        assert.strictEqual((error as ParsingError).rawContent, response, '应该包含原始内容');
      }
    });
  });

  // 测试边界情况
  suite('边界情况', () => {
    test('应该正确处理没有思考标签的响应', () => {
      const response = '这是一个没有思考标签的普通响应';
      const result = parser.parseResponse(response);
      
      assert.strictEqual(result, response, '应该返回原始内容');
    });

    test('应该正确处理只有开始标签没有结束标签的情况', () => {
      const response = '内容<think>未闭合的思考';
      const result = parser.parseResponse(response);
      
      // 正则表达式要求闭合标签，所以未闭合的标签不会被移除
      assert.ok(result.includes('<think>'), '应该保留未闭合的标签');
      assert.ok(result.includes('未闭合的思考'), '应该保留内容');
    });

    test('应该正确处理标签内容为空的情况', () => {
      const response = '前面<think></think>后面';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('<think>'), '不应该包含标签');
      assert.ok(!result.includes('</think>'), '不应该包含标签');
      assert.ok(result.includes('前面'), '应该包含前面');
      assert.ok(result.includes('后面'), '应该包含后面');
    });

    test('应该正确处理多个相同类型的标签', () => {
      const response = 'A<think>1</think>B<think>2</think>C<think>3</think>D';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('1'), '不应该包含 1');
      assert.ok(!result.includes('2'), '不应该包含 2');
      assert.ok(!result.includes('3'), '不应该包含 3');
      assert.ok(result.includes('A'), '应该包含 A');
      assert.ok(result.includes('B'), '应该包含 B');
      assert.ok(result.includes('C'), '应该包含 C');
      assert.ok(result.includes('D'), '应该包含 D');
    });

    test('应该正确处理混合不同类型的标签', () => {
      const response = 'A<think>1</think>B<thinking>2</thinking>C<thought>3</thought>D';
      const result = parser.parseResponse(response);
      
      assert.ok(!result.includes('1'), '不应该包含 1');
      assert.ok(!result.includes('2'), '不应该包含 2');
      assert.ok(!result.includes('3'), '不应该包含 3');
      assert.ok(result.includes('A'), '应该包含 A');
      assert.ok(result.includes('B'), '应该包含 B');
      assert.ok(result.includes('C'), '应该包含 C');
      assert.ok(result.includes('D'), '应该包含 D');
    });

    test('应该正确清理多余的空行', () => {
      const response = `第一段

<think>思考</think>



第二段`;
      const result = parser.parseResponse(response);
      
      assert.ok(result.includes('第一段'), '应该包含第一段');
      assert.ok(result.includes('第二段'), '应该包含第二段');
      // 验证没有超过两个连续的换行符
      assert.ok(!result.includes('\n\n\n'), '不应该有三个连续换行符');
    });

    test('应该正确处理包含特殊字符的内容', () => {
      const response = '特殊字符：<think>$%^&*()</think>保留：$%^&*()';
      const result = parser.parseResponse(response);
      
      assert.ok(result.includes('特殊字符：'), '应该包含特殊字符前缀');
      assert.ok(result.includes('保留：$%^&*()'), '应该保留标签外的特殊字符');
      assert.ok(!result.includes('<think>'), '不应该包含标签');
    });
  });
});

