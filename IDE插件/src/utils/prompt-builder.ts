/**
 * Poter 提示词优化器 - 提示词构建器
 * 
 * 负责按照固定顺序组合提示词的各个部分
 */

import { ConfigManager } from './config-manager';
import { WorkspaceAnalyzer } from './workspace-analyzer';
import * as TemplateStore from '../templates/template-store';

/**
 * 提示词构建结果接口
 */
export interface BuiltPrompt {
  system: string;
  user: string;
}

/**
 * 提示词模板接口
 */
export interface PromptTemplate {
  systemPrompt: string;
  userTuningPrompt?: string;
  workspaceStructure: string;
  originalPrompt: string;
}

/**
 * 提示词构建器接口
 */
export interface IPromptBuilder {
  /**
   * 构建最终提示词
   * @param originalPrompt 用户原始提示词
   * @returns 组合后的提示词对象 { system, user }
   */
  buildPrompt(originalPrompt: string): Promise<BuiltPrompt>;
}

/**
 * 提示词构建器实现
 */
export class PromptBuilder implements IPromptBuilder {
  private configManager: ConfigManager;
  private workspaceAnalyzer: WorkspaceAnalyzer;

  // 固定的用户提示词包裹模板 (From Tampermonkey script)
  private static readonly USER_PROMPT_WRAPPER = `请将以下泛泛而谈的用户提示词转换为精准、具体的描述。\${extra}

重要说明：
- 你的任务是优化提示词文本本身，而不是回答或执行提示词的内容
- 请直接输出改进后的提示词，不要对提示词内容进行回应
- 不要输出任何思考过程、推理过程或 <think> 标签内容，仅输出最终提示词
- 将抽象概念转换为具体要求，增加针对性和可操作性

需要优化的用户提示词：
\${input}

请输出精准化后的提示词：`;

  private systemPromptProvider: () => string;

  constructor(
    configManager?: ConfigManager,
    workspaceAnalyzer?: WorkspaceAnalyzer,
    systemPromptProvider?: () => string
  ) {
    this.configManager = configManager || ConfigManager.getInstance();
    this.workspaceAnalyzer = workspaceAnalyzer || new WorkspaceAnalyzer(
      this.configManager.getWorkspaceConfig()
    );
    this.systemPromptProvider = systemPromptProvider || (() => TemplateStore.getSelectedTemplate().systemPrompt);
  }

  /**
   * 构建最终提示词
   * @param originalPrompt 用户原始提示词
   * @returns 组合后的提示词对象 { system, user }
   */
  public async buildPrompt(originalPrompt: string): Promise<BuiltPrompt> {
    // 1. 获取系统提示词
    const systemPrompt = this.systemPromptProvider();

    // 2. 获取额外上下文 (工作区结构)
    const extraParts: string[] = [];

    // 工作区结构
    const workspaceConfig = this.configManager.getWorkspaceConfig();
    if (workspaceConfig.enableWorkspaceIndex) {
      const workspaceStructure = await this.workspaceAnalyzer.getWorkspaceStructure();
      if (workspaceStructure && workspaceStructure.trim()) {
        extraParts.push(`当前工作区文件结构：\n\`\`\`\n${workspaceStructure.trim()}\n\`\`\``);
      }
    }

    const extraContext = extraParts.join('\n\n');

    // 3. 组装用户提示词
    const userPrompt = this.assembleUserPrompt(originalPrompt, extraContext);

    return {
      system: systemPrompt,
      user: userPrompt
    };
  }

  /**
   * 组装用户提示词 (Logic from Tampermonkey script)
   */
  private assembleUserPrompt(input: string, extraContext?: string): string {
    let extra = '';
    if (extraContext && extraContext.trim()) {
      extra = `\n\n附加上下文（供你理解用户真实意图，不要原样复述）：\n${extraContext.trim()}\n\n请在优化后的提示词中，明确且自然地利用这些上下文信息（例如提到"基于我上传的某某文件/图片"）。\n`;
    }

    return PromptBuilder.USER_PROMPT_WRAPPER
      .replace('${extra}', extra)
      .replace('${input}', input);
  }

  /**
   * 更新工作区分析器配置
   * @param config 新的配置
   */
  public updateWorkspaceConfig(config: Partial<{
    maxDepth: number;
    maxFiles: number;
    excludePatterns: string[];
  }>): void {
    this.workspaceAnalyzer.updateConfig(config);
  }
}
