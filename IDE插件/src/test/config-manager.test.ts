/**
 * Poter 提示词优化器 - ConfigManager 测试
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import { ConfigManager } from '../utils/config-manager';

suite('ConfigManager 属性测试', () => {
  let configManager: ConfigManager;

  setup(() => {
    configManager = ConfigManager.getInstance();
  });

  // Feature: prompt-optimizer, Property 5: 配置的持久化往返
  // Validates: Requirements 8.2
  test('property: 配置的持久化往返', async function () {
    // 增加超时时间，因为属性测试需要运行多次迭代
    this.timeout(60000);

    // 定义配置生成器
    const apiConfigArbitrary = fc.record({
      url: fc.webUrl(),
      key: fc.string({ minLength: 10, maxLength: 50 }),
      model: fc.constantFrom('gpt-4', 'gpt-3.5-turbo', 'claude-3', 'deepseek-chat'),
      timeout: fc.integer({ min: 5000, max: 60000 })
    });

    const promptsConfigArbitrary = fc.record({
      system: fc.string({ minLength: 20, maxLength: 500 }),
      userTuning: fc.option(fc.string({ minLength: 10, maxLength: 200 }), { nil: undefined })
    });

    const workspaceConfigArbitrary = fc.record({
      maxDepth: fc.integer({ min: 1, max: 10 }),
      maxFiles: fc.integer({ min: 10, max: 500 }),
      excludePatterns: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 10 }),
      enableWorkspaceIndex: fc.boolean()
    });

    const uiConfigArbitrary = fc.record({
      showSuccessMessage: fc.boolean(),
      showLoadingIndicator: fc.boolean()
    });

    const configArbitrary = fc.record({
      api: apiConfigArbitrary,
      prompts: promptsConfigArbitrary,
      workspace: workspaceConfigArbitrary,
      ui: uiConfigArbitrary
    });

    // 运行属性测试
    await fc.assert(
      fc.asyncProperty(configArbitrary, async (originalConfig) => {
        try {
          // 保存配置
          await configManager.saveConfig(originalConfig);

          // 等待配置更新生效
          await new Promise(resolve => setTimeout(resolve, 100));

          // 读取配置
          const retrievedConfig = configManager.getFullConfig();

          // 验证 API 配置
          assert.strictEqual(retrievedConfig.api.url, originalConfig.api.url, 'API URL 应该匹配');
          assert.strictEqual(retrievedConfig.api.key, originalConfig.api.key, 'API Key 应该匹配');
          assert.strictEqual(retrievedConfig.api.model, originalConfig.api.model, 'API Model 应该匹配');
          assert.strictEqual(retrievedConfig.api.timeout, originalConfig.api.timeout, 'API Timeout 应该匹配');

          // 验证提示词配置
          assert.strictEqual(retrievedConfig.prompts.system, originalConfig.prompts.system, '系统提示词应该匹配');

          // 验证工作区配置
          assert.strictEqual(retrievedConfig.workspace.maxDepth, originalConfig.workspace.maxDepth, '最大深度应该匹配');
          assert.strictEqual(retrievedConfig.workspace.maxFiles, originalConfig.workspace.maxFiles, '最大文件数应该匹配');
          assert.deepStrictEqual(retrievedConfig.workspace.excludePatterns, originalConfig.workspace.excludePatterns, '排除模式应该匹配');
          assert.strictEqual(retrievedConfig.workspace.enableWorkspaceIndex, originalConfig.workspace.enableWorkspaceIndex, '启用工作区索引配置应该匹配');

          // 验证 UI 配置
          assert.strictEqual(retrievedConfig.ui.showSuccessMessage, originalConfig.ui.showSuccessMessage, '显示成功消息配置应该匹配');
          assert.strictEqual(retrievedConfig.ui.showLoadingIndicator, originalConfig.ui.showLoadingIndicator, '显示加载指示器配置应该匹配');

          return true;
        } catch (error) {
          console.error('属性测试失败:', error);
          throw error;
        }
      }),
      { numRuns: 100 }
    );
  });
});

suite('ConfigManager 单元测试', () => {
  let configManager: ConfigManager;

  setup(() => {
    configManager = ConfigManager.getInstance();
  });

  // Requirements: 8.2, 11.3
  test('应该拒绝空 API Key', () => {
    const invalidConfig = {
      api: {
        url: 'https://api.openai.com/v1/chat/completions',
        key: '',
        model: 'gpt-4',
        timeout: 30000
      }
    };

    const result = configManager.validateConfig(invalidConfig);
    assert.strictEqual(result.valid, false, '配置验证应该失败');
    assert.ok(result.errors.some(e => e.includes('API Key')), '错误消息应该提到 API Key');
  });

  // Requirements: 8.2, 11.3
  test('应该拒绝无效的 URL 格式', () => {
    const invalidConfig = {
      api: {
        url: 'not-a-valid-url',
        key: 'sk-test123',
        model: 'gpt-4',
        timeout: 30000
      }
    };

    const result = configManager.validateConfig(invalidConfig);
    assert.strictEqual(result.valid, false, '配置验证应该失败');
    assert.ok(result.errors.some(e => e.includes('URL')), '错误消息应该提到 URL');
  });

  // Requirements: 8.2, 11.3
  test('应该拒绝空模型名称', () => {
    const invalidConfig = {
      api: {
        url: 'https://api.openai.com/v1/chat/completions',
        key: 'sk-test123',
        model: '',
        timeout: 30000
      }
    };

    const result = configManager.validateConfig(invalidConfig);
    assert.strictEqual(result.valid, false, '配置验证应该失败');
    assert.ok(result.errors.some(e => e.includes('模型名称')), '错误消息应该提到模型名称');
  });

  // Requirements: 8.2, 11.3
  test('应该拒绝无效的超时时间', () => {
    const invalidConfig1 = {
      api: {
        url: 'https://api.openai.com/v1/chat/completions',
        key: 'sk-test123',
        model: 'gpt-4',
        timeout: 0
      }
    };

    const result1 = configManager.validateConfig(invalidConfig1);
    assert.strictEqual(result1.valid, false, '配置验证应该失败（超时为0）');
    assert.ok(result1.errors.some(e => e.includes('超时时间')), '错误消息应该提到超时时间');

    const invalidConfig2 = {
      api: {
        url: 'https://api.openai.com/v1/chat/completions',
        key: 'sk-test123',
        model: 'gpt-4',
        timeout: 400000
      }
    };

    const result2 = configManager.validateConfig(invalidConfig2);
    assert.strictEqual(result2.valid, false, '配置验证应该失败（超时过大）');
    assert.ok(result2.errors.some(e => e.includes('超时时间')), '错误消息应该提到超时时间');
  });

  // Requirements: 8.2, 11.3
  test('应该拒绝空系统提示词', () => {
    const invalidConfig = {
      prompts: {
        system: '',
        userTuning: undefined
      }
    };

    const result = configManager.validateConfig(invalidConfig);
    assert.strictEqual(result.valid, false, '配置验证应该失败');
    assert.ok(result.errors.some(e => e.includes('系统提示词')), '错误消息应该提到系统提示词');
  });

  // Requirements: 8.2, 11.3
  test('应该拒绝无效的工作区配置', () => {
    const invalidConfig1 = {
      workspace: {
        maxDepth: 0,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      }
    };

    const result1 = configManager.validateConfig(invalidConfig1);
    assert.strictEqual(result1.valid, false, '配置验证应该失败（深度为0）');
    assert.ok(result1.errors.some(e => e.includes('最大深度')), '错误消息应该提到最大深度');

    const invalidConfig2 = {
      workspace: {
        maxDepth: 3,
        maxFiles: 0,
        excludePatterns: [],
        enableWorkspaceIndex: true
      }
    };

    const result2 = configManager.validateConfig(invalidConfig2);
    assert.strictEqual(result2.valid, false, '配置验证应该失败（文件数为0）');
    assert.ok(result2.errors.some(e => e.includes('最大文件数')), '错误消息应该提到最大文件数');
  });

  // Requirements: 8.2
  test('应该接受有效的配置', () => {
    const validConfig = {
      api: {
        url: 'https://api.openai.com/v1/chat/completions',
        key: 'sk-test123',
        model: 'gpt-4',
        timeout: 30000
      },
      prompts: {
        system: '你是一个指令重写引擎。',
        userTuning: undefined
      },
      workspace: {
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: ['node_modules', '.git'],
        enableWorkspaceIndex: true
      },
      ui: {
        showSuccessMessage: false,
        showLoadingIndicator: true
      }
    };

    const result = configManager.validateConfig(validConfig);
    assert.strictEqual(result.valid, true, '配置验证应该成功');
    assert.strictEqual(result.errors.length, 0, '不应该有错误消息');
  });

  // Requirements: 8.2
  test('应该正确处理默认值', () => {
    const config = configManager.getFullConfig();

    // 验证默认值存在
    assert.ok(config.api.url, 'API URL 应该有默认值');
    assert.ok(config.api.model, 'API Model 应该有默认值');
    assert.ok(config.api.timeout > 0, 'API Timeout 应该有默认值');
    assert.ok(config.prompts.system, '系统提示词应该有默认值');
    assert.ok(config.workspace.maxDepth > 0, '最大深度应该有默认值');
    assert.ok(config.workspace.maxFiles > 0, '最大文件数应该有默认值');
    assert.ok(Array.isArray(config.workspace.excludePatterns), '排除模式应该是数组');
  });
});

