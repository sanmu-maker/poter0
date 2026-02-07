/**
 * Poter 提示词优化器 - PromptBuilder 属性测试
 * 
 * Feature: prompt-optimizer, Property 4: 提示词模板的组合顺序
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import { PromptBuilder } from '../utils/prompt-builder';

suite('PromptBuilder Property Tests', () => {

  /**
   * Property 4: 提示词模板的组合顺序和内容完整性
   * 
   * 对于任何有效的提示词组件（系统提示词、用户微调提示词、工作区结构、原始提示词），
   * 构建的最终提示词对象应该包含所有非空组件。
   * 系统提示词在 .system 字段。
   * 其他内容在 .user 字段的 wrapper 中。
   * 
   * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5
   */
  test('Property 4: 提示词模板的组合顺序和内容完整性', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          // 确保系统提示词至少包含一个非空白字符
          systemPrompt: fc.string({ minLength: 10, maxLength: 100 })
            .filter(s => s.trim().length > 0),
          userTuning: fc.option(fc.string({ minLength: 5, maxLength: 50 })),
          workspaceStructure: fc.string({ minLength: 5, maxLength: 100 }),
          // 确保原始提示词至少包含一个非空白字符
          originalPrompt: fc.string({ minLength: 1, maxLength: 100 })
            .filter(s => s.trim().length > 0)
        }),
        async (components) => {
          // 创建模拟的 ConfigManager
          const mockConfigManager = {
            getSystemPrompt: () => components.systemPrompt,
            getUserTuningPrompt: () => components.userTuning,
            getWorkspaceConfig: () => ({
              maxDepth: 3,
              maxFiles: 100,
              excludePatterns: []
            })
          } as any;

          // 创建模拟的 WorkspaceAnalyzer
          const mockWorkspaceAnalyzer = {
            getWorkspaceStructure: async () => components.workspaceStructure,
            updateConfig: () => { }
          } as any;

          // 创建 PromptBuilder 实例
          const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer);

          // 构建提示词
          const result = await builder.buildPrompt(components.originalPrompt);

          // 验证：System Prompt 正确
          assert.strictEqual(result.system, components.systemPrompt);

          // 验证：User Prompt 不为空
          assert.ok(result.user.length > 0, 'User提示词不应为空');

          // 验证：User Prompt 包含原始提示词
          assert.ok(
            result.user.includes(components.originalPrompt.trim()),
            'User提示词应包含原始提示词'
          );

          // 如果工作区结构非空，验证其包含在 User Prompt 中
          if (components.workspaceStructure.trim() !== '') {
            assert.ok(
              result.user.includes(components.workspaceStructure.trim()),
              'User提示词应包含工作区结构'
            );
          }

          // 如果用户微调提示词存在且非空，验证其包含在 User Prompt 中
          if (components.userTuning && components.userTuning.trim() !== '') {
            assert.ok(
              result.user.includes(components.userTuning.trim()),
              'User提示词应包含用户微调提示词'
            );
          }

          // 验证：顺序 (简单验证 Extra Context 在 Wrapper 中)
          // 这里的顺序是：wrapper start -> extra -> wrapper middle -> input -> wrapper end
          // Extra context = tuning + workspace

          const userTuning = components.userTuning?.trim();
          const workspace = components.workspaceStructure.trim();

          // 如果两者都存在，User Tuning 应在 Workspace 之前 (based on implementation: extraParts.push(tuning); extraParts.push(workspace))
          if (userTuning && workspace) {
            const tuningIndex = result.user.indexOf(userTuning);
            const workspaceIndex = result.user.indexOf(workspace);
            assert.ok(tuningIndex < workspaceIndex, 'User prompt中，用户微调应在工作区结构之前');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * 额外属性测试：空字符串处理
   * 
   * 验证当某些组件为空字符串时，构建器能够正确处理
   */
  test('Property: 空字符串组件处理', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          // 确保系统提示词至少包含一个非空白字符
          systemPrompt: fc.string({ minLength: 10 })
            .filter(s => s.trim().length > 0),
          userTuning: fc.option(fc.constantFrom('', '   ', 'valid content')),
          workspaceStructure: fc.constantFrom('', '   ', 'valid structure'),
          // 确保原始提示词至少包含一个非空白字符
          originalPrompt: fc.string({ minLength: 1 })
            .filter(s => s.trim().length > 0)
        }),
        async (components) => {
          const mockConfigManager = {
            getSystemPrompt: () => components.systemPrompt,
            getUserTuningPrompt: () => components.userTuning,
            getWorkspaceConfig: () => ({
              maxDepth: 3,
              maxFiles: 100,
              excludePatterns: []
            })
          } as any;

          const mockWorkspaceAnalyzer = {
            getWorkspaceStructure: async () => components.workspaceStructure,
            updateConfig: () => { }
          } as any;

          const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer);
          const result = await builder.buildPrompt(components.originalPrompt);

          // 验证：System正确
          assert.strictEqual(result.system, components.systemPrompt);

          // 验证：User包含Input
          assert.ok(
            result.user.includes(components.originalPrompt.trim()),
            '原始提示词必须存在'
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * 额外属性测试：特殊字符处理
   * 
   * 验证提示词构建器能够正确处理包含特殊字符的内容
   */
  test('Property: 特殊字符处理', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          // 确保系统提示词至少包含一个非空白字符
          systemPrompt: fc.string({ minLength: 10 })
            .filter(s => s.trim().length > 0),
          userTuning: fc.option(fc.string({ minLength: 5 })),
          workspaceStructure: fc.string({ minLength: 5 }),
          // 确保原始提示词至少包含一个非空白字符
          originalPrompt: fc.string({ minLength: 1 })
            .filter(s => s.trim().length > 0)
        }),
        async (components) => {
          const mockConfigManager = {
            getSystemPrompt: () => components.systemPrompt,
            getUserTuningPrompt: () => components.userTuning,
            getWorkspaceConfig: () => ({
              maxDepth: 3,
              maxFiles: 100,
              excludePatterns: []
            })
          } as any;

          const mockWorkspaceAnalyzer = {
            getWorkspaceStructure: async () => components.workspaceStructure,
            updateConfig: () => { }
          } as any;

          const builder = new PromptBuilder(mockConfigManager, mockWorkspaceAnalyzer);
          const result = await builder.buildPrompt(components.originalPrompt);

          // 验证：所有组件的内容都应该完整保留
          assert.strictEqual(result.system, components.systemPrompt);

          assert.ok(
            result.user.includes(components.originalPrompt.trim()),
            '原始提示词内容应完整保留'
          );

          if (components.userTuning && components.userTuning.trim() !== '') {
            assert.ok(
              result.user.includes(components.userTuning.trim()),
              '用户微调提示词内容应完整保留'
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

