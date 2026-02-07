/**
 * Poter 提示词优化器 - PromptBuilder 单元测试
 * 
 * 测试缺少用户微调提示词的情况和各部分的正确包含
 * Requirements: 3.5
 */

import * as assert from 'assert';
import { PromptBuilder } from '../utils/prompt-builder';

suite('PromptBuilder 单元测试', () => {

  /**
   * 测试：缺少用户微调提示词的情况
   * Requirements: 3.5
   */
  test('应该在没有用户微调提示词时正确构建提示词', async () => {
    // 创建模拟的 ConfigManager（没有用户微调提示词）
    const mockConfigManager = {
      getSystemPrompt: () => '这是系统提示词',
      getUserTuningPrompt: () => undefined, // 没有用户微调提示词
      getWorkspaceConfig: () => ({
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      })
    } as any;

    // 创建模拟的 WorkspaceAnalyzer
    const mockWorkspaceAnalyzer = {
      getWorkspaceStructure: async () => 'project/\n├── src/\n└── package.json',
      updateConfig: () => { }
    } as any;

    // 创建 PromptBuilder 实例
    const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer, () => mockConfigManager.getSystemPrompt());

    // 构建提示词
    const result = await builder.buildPrompt('优化这个提示词');

    // 验证：包含系统提示词
    assert.strictEqual(result.system, '这是系统提示词', 'System 字段应包含系统提示词');

    // 验证：User 字段包含 wrapper 信息
    assert.ok(result.user.includes('请将以下泛泛而谈的用户提示词转换为精准、具体的描述'), 'User 字段应包含 Wrapper');

    // 验证：不包含用户微调提示词
    assert.ok(!result.user.includes('用户自定义微调要求'), '不应包含用户微调提示词标题');

    // 验证：包含工作区结构
    assert.ok(result.user.includes('project/'), '应包含工作区结构 content');
    assert.ok(result.user.includes('当前工作区文件结构'), '应包含工作区结构标题');

    // 验证：包含原始提示词
    assert.ok(result.user.includes('优化这个提示词'), '应包含原始提示词');
  });

  /**
   * 测试：用户微调提示词为空字符串时的处理
   * Requirements: 3.5
   */
  test('应该在用户微调提示词为空字符串时跳过该部分', async () => {
    const mockConfigManager = {
      getSystemPrompt: () => '系统提示词',
      getUserTuningPrompt: () => '', // 空字符串
      getWorkspaceConfig: () => ({
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      })
    } as any;

    const mockWorkspaceAnalyzer = {
      getWorkspaceStructure: async () => 'project/',
      updateConfig: () => { }
    } as any;

    const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer, () => mockConfigManager.getSystemPrompt());
    const result = await builder.buildPrompt('测试提示词');

    // 验证：User 字段不包含微调提示词
    assert.ok(!result.user.includes('用户自定义微调要求'), '不应包含用户微调提示词标题');
  });

  /**
   * 测试：用户微调提示词为纯空白字符时的处理
   * Requirements: 3.5
   */
  test('应该在用户微调提示词为纯空白字符时跳过该部分', async () => {
    const mockConfigManager = {
      getSystemPrompt: () => '系统提示词',
      getUserTuningPrompt: () => '   \n\t  ', // 纯空白字符
      getWorkspaceConfig: () => ({
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      })
    } as any;

    const mockWorkspaceAnalyzer = {
      getWorkspaceStructure: async () => 'project/',
      updateConfig: () => { }
    } as any;

    const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer, () => mockConfigManager.getSystemPrompt());
    const result = await builder.buildPrompt('测试提示词');

    // 验证：User 字段不包含微调提示词
    assert.ok(!result.user.includes('用户自定义微调要求'), '不应包含用户微调提示词标题');
  });

  /**
   * 测试：各部分的正确包含（包含用户微调提示词）
   * Requirements: 3.1, 3.2, 3.3, 3.4, 3.5
   */
  test('应该正确包含所有部分（包括用户微调提示词）', async () => {
    const mockConfigManager = {
      getSystemPrompt: () => '系统提示词内容',
      getUserTuningPrompt: () => '用户微调内容',
      getWorkspaceConfig: () => ({
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      })
    } as any;

    const mockWorkspaceAnalyzer = {
      getWorkspaceStructure: async () => 'project/\n├── src/',
      updateConfig: () => { }
    } as any;

    const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer, () => mockConfigManager.getSystemPrompt());
    const result = await builder.buildPrompt('原始提示词');

    // 验证：包含所有部分
    assert.strictEqual(result.system, '系统提示词内容', '应包含系统提示词');
    assert.ok(result.user.includes('用户微调内容'), '应包含用户微调提示词');
    assert.ok(result.user.includes('project/'), '应包含工作区结构');
    assert.ok(result.user.includes('原始提示词'), '应包含原始提示词');

    // 验证：包含各部分的 section 标记 (User context)
    assert.ok(result.user.includes('用户自定义微调要求'), '应包含用户微调提示词标题');
    assert.ok(result.user.includes('当前工作区文件结构'), '应包含工作区结构标题');
    assert.ok(result.user.includes('需要优化的用户提示词'), '应包含原始提示词Wrapper部分');
  });

  /**
   * 测试：工作区结构为空时的处理
   * Requirements: 3.4
   */
  test('应该在工作区结构为空时跳过该部分', async () => {
    const mockConfigManager = {
      getSystemPrompt: () => '系统提示词',
      getUserTuningPrompt: () => undefined,
      getWorkspaceConfig: () => ({
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      })
    } as any;

    const mockWorkspaceAnalyzer = {
      getWorkspaceStructure: async () => '', // 空工作区结构
      updateConfig: () => { }
    } as any;

    const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer, () => mockConfigManager.getSystemPrompt());
    const result = await builder.buildPrompt('测试提示词');

    // 验证：不包含工作区结构标题
    assert.ok(!result.user.includes('当前工作区文件结构'), '不应包含工作区结构标题');

    // 验证：仍然包含其他必需部分
    assert.strictEqual(result.system, '系统提示词', '应包含系统提示词');
    assert.ok(result.user.includes('测试提示词'), '应包含原始提示词');
  });

  /**
   * 测试：多行内容的正确处理
   * Requirements: 3.1, 3.2, 3.3, 3.4
   */
  test('应该正确处理多行内容', async () => {
    const multilineSystem = '系统提示词第一行\n系统提示词第二行\n系统提示词第三行';
    const multilineOriginal = '原始提示词第一行\n原始提示词第二行';

    const mockConfigManager = {
      getSystemPrompt: () => multilineSystem,
      getUserTuningPrompt: () => undefined,
      getWorkspaceConfig: () => ({
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      })
    } as any;

    const mockWorkspaceAnalyzer = {
      getWorkspaceStructure: async () => 'project/\n├── src/\n└── test/',
      updateConfig: () => { }
    } as any;

    const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer, () => mockConfigManager.getSystemPrompt());
    const result = await builder.buildPrompt(multilineOriginal);

    // 验证：多行内容完整保留
    assert.strictEqual(result.system, multilineSystem);
    assert.ok(result.user.includes('原始提示词第一行'), '应包含原始提示词第一行');
    assert.ok(result.user.includes('原始提示词第二行'), '应包含原始提示词第二行');
  });

  /**
   * 测试：特殊字符的正确处理
   * Requirements: 3.1, 3.2, 3.3, 3.4
   */
  test('应该正确处理包含特殊字符的内容', async () => {
    const specialChars = '包含特殊字符：<>[]{}()!@#$%^&*';

    const mockConfigManager = {
      getSystemPrompt: () => specialChars,
      getUserTuningPrompt: () => undefined,
      getWorkspaceConfig: () => ({
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      })
    } as any;

    const mockWorkspaceAnalyzer = {
      getWorkspaceStructure: async () => 'project/',
      updateConfig: () => { }
    } as any;

    const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer, () => mockConfigManager.getSystemPrompt());
    const result = await builder.buildPrompt('测试');

    // 验证：特殊字符完整保留
    assert.strictEqual(result.system, specialChars, 'System应完整保留特殊字符');
  });

  /**
   * 测试：updateWorkspaceConfig 方法
   */
  test('应该能够更新工作区配置', () => {
    const mockConfigManager = {
      getSystemPrompt: () => '系统提示词',
      getUserTuningPrompt: () => undefined,
      getWorkspaceConfig: () => ({
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: [],
        enableWorkspaceIndex: true
      })
    } as any;

    let updatedConfig: any = null;
    const mockWorkspaceAnalyzer = {
      getWorkspaceStructure: async () => 'project/',
      updateConfig: (config: any) => {
        updatedConfig = config;
      }
    } as any;

    const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer, () => mockConfigManager.getSystemPrompt());

    // 更新配置
    const newConfig = {
      maxDepth: 5,
      maxFiles: 200
    };
    builder.updateWorkspaceConfig(newConfig);

    // 验证：配置已更新
    assert.ok(updatedConfig !== null, '应该调用了 updateConfig');
    assert.strictEqual(updatedConfig.maxDepth, 5, 'maxDepth 应该更新为 5');
    assert.strictEqual(updatedConfig.maxFiles, 200, 'maxFiles 应该更新为 200');
  });
});

