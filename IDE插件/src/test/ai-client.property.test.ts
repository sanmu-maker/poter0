/**
 * Poter 提示词优化器 - AIClient 属性测试
 * 
 * Feature: prompt-optimizer
 * Property 6: API 请求格式的 OpenAI 兼容性
 * Property 14: API 连接测试的可靠性
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import { AIClient } from '../utils/ai-client';
import { APIConfiguration } from '../types';

suite('AIClient Property Tests', () => {

  // Feature: prompt-optimizer, Property 6: API 请求格式的 OpenAI 兼容性
  test('property: API request format is OpenAI compatible', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          url: fc.constant('https://api.openai.com/v1/chat/completions'),
          key: fc.string({ minLength: 10, maxLength: 50 }),
          model: fc.oneof(
            fc.constant('gpt-4'),
            fc.constant('gpt-3.5-turbo'),
            fc.constant('gpt-4-turbo')
          ),
          timeout: fc.integer({ min: 5000, max: 60000 }),
          prompt: fc.string({ minLength: 1, maxLength: 500 })
        }),
        async (data) => {
          const config: APIConfiguration = {
            url: data.url,
            key: data.key,
            model: data.model,
            timeout: data.timeout
          };

          // 拦截 axios 请求以验证格式
          let capturedRequest: any = null;

          const mockPost = async (_url: string, requestData: any) => {
            capturedRequest = requestData;
            // 模拟成功响应
            return {
              data: {
                id: 'test-id',
                object: 'chat.completion',
                created: Date.now(),
                model: config.model,
                choices: [
                  {
                    index: 0,
                    message: {
                      role: 'assistant' as const,
                      content: 'test response'
                    },
                    finish_reason: 'stop'
                  }
                ]
              },
              status: 200,
              statusText: 'OK',
              headers: {},
              config: {} as any
            };
          };

          // 临时替换 axios 实例的 post 方法
          const client = new AIClient(config);
          (client as any).axiosInstance.post = mockPost;

          try {
            await client.sendRequest({ system: 'system prompt', user: data.prompt });

            // 验证请求格式符合 OpenAI 规范
            assert.ok(capturedRequest !== null, '应该捕获到请求');
            if (capturedRequest) {
              assert.ok(capturedRequest.model, '请求应该包含 model 字段');
              assert.strictEqual(capturedRequest.model, data.model, 'model 应该匹配配置');
              assert.ok(Array.isArray(capturedRequest.messages), 'messages 应该是数组');
              assert.ok(capturedRequest.messages.length > 0, 'messages 不应该为空');

              // 验证消息格式
              const message = capturedRequest.messages[0];
              assert.ok(message.role, '消息应该包含 role 字段');
              assert.ok(['system', 'user', 'assistant'].includes(message.role), 'role 应该是有效值');
              assert.ok(message.content, '消息应该包含 content 字段');
              assert.strictEqual(typeof message.content, 'string', 'content 应该是字符串');
            }
          } catch (error) {
            // 如果是网络错误，跳过此测试用例
            if (error instanceof Error && error.message.includes('网络')) {
              return;
            }
            throw error;
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: prompt-optimizer, Property 14: API 连接测试的可靠性
  test('property: API connection test reliability', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          url: fc.oneof(
            fc.constant('https://api.openai.com/v1/chat/completions'),
            fc.constant('https://invalid-url-that-does-not-exist.com/api'),
            fc.constant('http://localhost:9999/api')
          ),
          key: fc.oneof(
            fc.string({ minLength: 10, maxLength: 50 }),
            fc.constant(''),
            fc.constant('invalid-key')
          ),
          model: fc.constant('gpt-4'),
          timeout: fc.integer({ min: 1000, max: 5000 }),
          shouldSucceed: fc.boolean()
        }),
        async (data) => {
          const config: APIConfiguration = {
            url: data.url,
            key: data.key,
            model: data.model,
            timeout: data.timeout
          };

          const client = new AIClient(config);

          // 模拟不同的响应场景
          const mockPost = async () => {
            if (data.shouldSucceed) {
              return {
                data: {
                  id: 'test-id',
                  object: 'chat.completion',
                  created: Date.now(),
                  model: config.model,
                  choices: [
                    {
                      index: 0,
                      message: {
                        role: 'assistant' as const,
                        content: 'test'
                      },
                      finish_reason: 'stop'
                    }
                  ]
                },
                status: 200,
                statusText: 'OK',
                headers: {},
                config: {} as any
              };
            } else {
              // 模拟失败场景
              const error: any = new Error('Network Error');
              error.isAxiosError = true;
              error.code = 'ECONNREFUSED';
              throw error;
            }
          };

          (client as any).axiosInstance.post = mockPost;

          const result = await client.testConnection();

          // 验证连接测试结果的可靠性
          assert.ok(typeof result.success === 'boolean', 'success 应该是布尔值');
          assert.ok(typeof result.message === 'string', 'message 应该是字符串');
          assert.ok(result.message.length > 0, 'message 不应该为空');

          if (result.latency !== undefined) {
            assert.ok(typeof result.latency === 'number', 'latency 应该是数字');
            assert.ok(result.latency >= 0, 'latency 应该是非负数');
          }

          // 验证成功和失败状态的一致性
          if (data.shouldSucceed) {
            assert.strictEqual(result.success, true, '成功场景应该返回 success: true');
          } else {
            assert.strictEqual(result.success, false, '失败场景应该返回 success: false');
            assert.ok(result.message.length > 0, '失败时应该提供错误信息');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
