/**
 * Poter 提示词优化器 - AIClient 单元测试
 * 
 * 测试 API 请求失败处理、超时处理和不同 HTTP 状态码的处理
 * Requirements: 4.4, 11.1
 */

import * as assert from 'assert';
import { AIClient } from '../utils/ai-client';
import { APIConfiguration } from '../types';
import { NetworkError, APIError } from '../utils/errors';

suite('AIClient 单元测试', () => {

  const validConfig: APIConfiguration = {
    url: 'https://api.openai.com/v1/chat/completions',
    key: 'test-api-key',
    model: 'gpt-4',
    timeout: 5000
  };

  test('应该在 API 请求超时时抛出 NetworkError', async () => {
    const client = new AIClient(validConfig);

    // 模拟超时错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('timeout of 5000ms exceeded');
      error.isAxiosError = true;
      error.code = 'ECONNABORTED';
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 NetworkError');
    } catch (error) {
      assert.ok(error instanceof NetworkError, '应该是 NetworkError 类型');
      assert.ok((error as Error).message.includes('超时'), '错误消息应该包含"超时"');
    }
  });

  test('应该在网络连接失败时抛出 NetworkError', async () => {
    const client = new AIClient(validConfig);

    // 模拟连接失败错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('connect ECONNREFUSED');
      error.isAxiosError = true;
      error.code = 'ECONNREFUSED';
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 NetworkError');
    } catch (error) {
      assert.ok(error instanceof NetworkError, '应该是 NetworkError 类型');
      assert.ok((error as Error).message.includes('无法连接'), '错误消息应该包含"无法连接"');
    }
  });

  test('应该在 DNS 解析失败时抛出 NetworkError', async () => {
    const client = new AIClient(validConfig);

    // 模拟 DNS 解析失败
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('getaddrinfo ENOTFOUND');
      error.isAxiosError = true;
      error.code = 'ENOTFOUND';
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 NetworkError');
    } catch (error) {
      assert.ok(error instanceof NetworkError, '应该是 NetworkError 类型');
      assert.ok((error as Error).message.includes('无法连接'), '错误消息应该包含"无法连接"');
    }
  });

  test('应该在 401 认证失败时抛出 APIError', async () => {
    const client = new AIClient(validConfig);

    // 模拟 401 错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('Request failed with status code 401');
      error.isAxiosError = true;
      error.response = {
        status: 401,
        data: {
          error: {
            message: 'Invalid API key'
          }
        }
      };
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 APIError');
    } catch (error) {
      assert.ok(error instanceof APIError, '应该是 APIError 类型');
      assert.strictEqual((error as APIError).statusCode, 401, '状态码应该是 401');
      assert.ok((error as Error).message.includes('认证失败'), '错误消息应该包含"认证失败"');
    }
  });

  test('应该在 429 请求频率超限时抛出 APIError', async () => {
    const client = new AIClient(validConfig);

    // 模拟 429 错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('Request failed with status code 429');
      error.isAxiosError = true;
      error.response = {
        status: 429,
        data: {
          error: {
            message: 'Rate limit exceeded'
          }
        }
      };
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 APIError');
    } catch (error) {
      assert.ok(error instanceof APIError, '应该是 APIError 类型');
      assert.strictEqual((error as APIError).statusCode, 429, '状态码应该是 429');
      assert.ok((error as Error).message.includes('请求频率超限'), '错误消息应该包含"请求频率超限"');
    }
  });

  test('应该在 400 请求格式无效时抛出 APIError', async () => {
    const client = new AIClient(validConfig);

    // 模拟 400 错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('Request failed with status code 400');
      error.isAxiosError = true;
      error.response = {
        status: 400,
        data: {
          error: {
            message: 'Invalid request format'
          }
        }
      };
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 APIError');
    } catch (error) {
      assert.ok(error instanceof APIError, '应该是 APIError 类型');
      assert.strictEqual((error as APIError).statusCode, 400, '状态码应该是 400');
      assert.ok((error as Error).message.includes('请求格式无效'), '错误消息应该包含"请求格式无效"');
    }
  });

  test('应该在 500 服务器错误时抛出 APIError', async () => {
    const client = new AIClient(validConfig);

    // 模拟 500 错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('Request failed with status code 500');
      error.isAxiosError = true;
      error.response = {
        status: 500,
        data: {
          error: {
            message: 'Internal server error'
          }
        }
      };
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 APIError');
    } catch (error) {
      assert.ok(error instanceof APIError, '应该是 APIError 类型');
      assert.strictEqual((error as APIError).statusCode, 500, '状态码应该是 500');
      assert.ok((error as Error).message.includes('服务器错误'), '错误消息应该包含"服务器错误"');
    }
  });

  test('应该在 502 网关错误时抛出 APIError', async () => {
    const client = new AIClient(validConfig);

    // 模拟 502 错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('Request failed with status code 502');
      error.isAxiosError = true;
      error.response = {
        status: 502,
        data: {
          message: 'Bad gateway'
        }
      };
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 APIError');
    } catch (error) {
      assert.ok(error instanceof APIError, '应该是 APIError 类型');
      assert.strictEqual((error as APIError).statusCode, 502, '状态码应该是 502');
      assert.ok((error as Error).message.includes('服务器错误'), '错误消息应该包含"服务器错误"');
    }
  });

  test('应该在 503 服务不可用时抛出 APIError', async () => {
    const client = new AIClient(validConfig);

    // 模拟 503 错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('Request failed with status code 503');
      error.isAxiosError = true;
      error.response = {
        status: 503,
        data: {
          message: 'Service unavailable'
        }
      };
      throw error;
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 APIError');
    } catch (error) {
      assert.ok(error instanceof APIError, '应该是 APIError 类型');
      assert.strictEqual((error as APIError).statusCode, 503, '状态码应该是 503');
      assert.ok((error as Error).message.includes('服务器错误'), '错误消息应该包含"服务器错误"');
    }
  });

  test('应该在响应格式无效时抛出 APIError', async () => {
    const client = new AIClient(validConfig);

    // 模拟无效响应格式
    (client as any).axiosInstance.post = async () => {
      return {
        data: {
          id: 'test-id',
          object: 'chat.completion',
          created: Date.now(),
          model: 'gpt-4',
          choices: [] // 空的 choices 数组
        },
        status: 200
      };
    };

    try {
      await client.sendRequest({ system: 'sys', user: 'test prompt' });
      assert.fail('应该抛出 APIError');
    } catch (error) {
      assert.ok(error instanceof APIError, '应该是 APIError 类型');
      assert.ok((error as Error).message.includes('响应格式无效'), '错误消息应该包含"响应格式无效"');
    }
  });

  test('应该正确处理成功的 API 响应', async () => {
    const client = new AIClient(validConfig);
    const expectedResponse = '这是优化后的提示词';

    // 模拟成功响应
    (client as any).axiosInstance.post = async () => {
      return {
        data: {
          id: 'test-id',
          object: 'chat.completion',
          created: Date.now(),
          model: 'gpt-4',
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: expectedResponse
              },
              finish_reason: 'stop'
            }
          ]
        },
        status: 200
      };
    };

    const result = await client.sendRequest({ system: 'sys', user: 'test prompt' });
    assert.strictEqual(result, expectedResponse, '应该返回正确的响应内容');
  });

  test('应该在连接测试超时时返回失败结果', async () => {
    const client = new AIClient(validConfig);

    // 模拟超时错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('timeout');
      error.isAxiosError = true;
      error.code = 'ETIMEDOUT';
      throw error;
    };

    const result = await client.testConnection();
    assert.strictEqual(result.success, false, '连接测试应该失败');
    assert.ok(result.message.includes('超时'), '错误消息应该包含"超时"');
    assert.ok(result.latency !== undefined, '应该返回延迟时间');
  });

  test('应该在连接测试成功时返回成功结果', async () => {
    const client = new AIClient(validConfig);

    // 模拟成功响应
    (client as any).axiosInstance.post = async () => {
      return {
        data: {
          id: 'test-id',
          object: 'chat.completion',
          created: Date.now(),
          model: 'gpt-4',
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: 'test'
              },
              finish_reason: 'stop'
            }
          ]
        },
        status: 200
      };
    };

    const result = await client.testConnection();
    assert.strictEqual(result.success, true, '连接测试应该成功');
    assert.strictEqual(result.message, '连接成功', '应该返回成功消息');
    assert.ok(result.latency !== undefined, '应该返回延迟时间');
    assert.ok(result.latency! >= 0, '延迟时间应该是非负数');
  });

  test('应该在连接测试遇到认证错误时返回失败结果', async () => {
    const client = new AIClient(validConfig);

    // 模拟 401 错误
    (client as any).axiosInstance.post = async () => {
      const error: any = new Error('Unauthorized');
      error.isAxiosError = true;
      error.response = {
        status: 401,
        data: {
          error: {
            message: 'Invalid API key'
          }
        }
      };
      throw error;
    };

    const result = await client.testConnection();
    assert.strictEqual(result.success, false, '连接测试应该失败');
    assert.ok(result.message.includes('认证失败'), '错误消息应该包含"认证失败"');
  });
});
