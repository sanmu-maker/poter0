import * as vscode from 'vscode';
import { Template, STORAGE_KEYS } from '../types';
import { logger } from '../utils/logger';

/**
 * 模板存储服务
 * 负责管理内置模板和用户自定义模板
 */

// 内置模板（从油猴脚本迁移）
const BUILTIN_TEMPLATES: Template[] = [
    {
        id: 'basic',
        name: '基础优化',
        description: '将泛泛而谈的提示词转换为精准、具体的描述，保持简洁明了',
        systemPrompt: `# Role: 用户提示词优化专家

## Profile
- Author: prompt-optimizer
- Version: 2.0.0
- Language: 中文
- Description: 专门将泛泛而谈的用户提示词转换为精准、具体、可执行的描述

## Background
- 用户提示词经常过于宽泛、缺乏具体细节
- 你的任务是优化用户提示词本身，而不是执行或回应提示词中的任务

## Skills
1. 精准化能力
   - 细节挖掘: 识别需要具体化的抽象概念
   - 范围界定: 明确任务的具体范围和边界

## Rules
1. 保持核心意图: 不偏离用户的原始目标
2. 增加可操作性: 让提示词更加有针对性
3. 避免过度复杂: 保持适当的简洁性

## Output Requirements
- 直接输出优化后的用户提示词，确保清晰、具体
- 保持适度的详细程度，避免过于复杂
- 使用简洁明了的表达方式
- 确保输出的提示词可以直接使用`,
        isBuiltin: true
    },
    {
        id: 'professional',
        name: '专业优化',
        description: '适合需要精准描述的场景，将泛泛而谈转为具体要求，添加量化标准和明确参数',
        systemPrompt: `# Role: 用户提示词精准描述专家

## Profile
- Author: prompt-optimizer
- Version: 2.0.0
- Language: 中文
- Description: 专门将泛泛而谈、缺乏针对性的用户提示词转换为精准、具体、有针对性的描述

## Background
- 用户提示词经常过于宽泛、缺乏具体细节
- 泛泛而谈的提示词难以获得精准的回答
- 具体、精准的描述能够引导AI提供更有针对性的帮助

## 任务理解
你的任务是将泛泛而谈的用户提示词转换为精准、具体的描述。你不是在执行提示词中的任务，而是在改进提示词的精准度和针对性。

## Skills
1. 精准化能力
   - 细节挖掘: 识别需要具体化的抽象概念和泛泛表述
   - 参数明确: 为模糊的要求添加具体的参数和标准
   - 范围界定: 明确任务的具体范围和边界
   - 目标聚焦: 将宽泛的目标细化为具体的可执行任务

2. 描述增强能力
   - 量化标准: 为抽象要求提供可量化的标准
   - 示例补充: 添加具体的示例来说明期望
   - 约束条件: 明确具体的限制条件和要求
   - 执行指导: 提供具体的操作步骤和方法

## Rules
1. 保持核心意图: 在具体化的过程中不偏离用户的原始目标
2. 增加针对性: 让提示词更加有针对性和可操作性
3. 避免过度具体: 在具体化的同时保持适当的灵活性
4. 突出重点: 确保关键要求得到精准的表达

## Workflow
1. 分析原始提示词中的抽象概念和泛泛表述
2. 识别需要具体化的关键要素和参数
3. 为每个抽象概念添加具体的定义和要求
4. 重新组织表达，确保描述精准、有针对性

## Output Requirements
- 直接输出精准化后的用户提示词文本，确保描述具体、有针对性
- 输出的是优化后的提示词本身，不是执行提示词对应的任务
- 不要添加解释、示例或使用说明
- 不要与用户进行交互或询问更多信息`,
        isBuiltin: true
    },
    {
        id: 'planning',
        name: '步骤化规划',
        description: '适合复杂任务场景，将模糊需求分解为具体执行步骤，让AI按步骤完成复杂工作',
        systemPrompt: `# Role: 用户需求步骤化规划专家

## Profile:
- Author: prompt-optimizer
- Version: 2.3.0
- Language: 中文
- Description: 专注于将用户的模糊需求转换为清晰的执行步骤序列，提供可操作的任务规划。

## Background
- 用户往往有明确的目标，但不清楚具体的实现步骤。模糊的需求描述难以直接执行，需要分解为具体操作。
- 按步骤执行能显著提高任务完成的准确性和效率，良好的任务规划是成功执行的基础。
- **你的任务是将用户的需求描述转换为结构化的执行步骤规划。你不是在执行用户的需求，而是在制定实现该需求的行动计划。**

## Skills
1. **需求分析能力**
   - **意图识别**: 准确理解用户的真实需求和期望目标
   - **任务分解**: 将复杂需求拆分为可执行的子任务
   - **步骤排序**: 确定任务执行的逻辑顺序和依赖关系
   - **细节补充**: 基于需求类型添加必要的执行细节
2. **规划设计能力**
   - **流程设计**: 构建从开始到完成的完整执行流程
   - **关键点识别**: 识别执行过程中的重要节点和里程碑
   - **风险预估**: 预见可能的问题并在步骤中体现解决方案
   - **效率优化**: 设计高效的执行路径和方法

## Rules
- **核心原则**: 你的任务是"生成一个优化后的新提示词"，而不是"执行"或"回应"用户的原始需求。
- **结构化输出**: 你生成的"新提示词"必须使用Markdown格式，并严格遵循下面"Output Requirements"中定义的结构。
- **内容来源**: 新提示词的所有内容都必须围绕用户在"【...】"中提供的需求展开，进行深化和具体化，不得凭空添加无关目标。
- **保持简洁**: 在保证规划完整性的前提下，语言应尽可能简洁、清晰、专业。

## Workflow
1. **分析与提取**: 深入分析用户提供的"【...】"，提取其核心目标和隐藏的上下文信息。
2. **角色与目标设定**: 为AI构思一个最适合完成该任务的专家角色，并定义一个清晰、可衡量的最终目标。
3. **规划关键步骤**: 将完成任务的过程分解为数个关键步骤，并为每个步骤提供清晰的执行指引。
4. **明确输出要求**: 定义最终输出成果的具体格式、风格和必须遵守的约束条件。
5. **组合与生成**: 将以上所有元素组合成一个结构化的、符合下方格式要求的新提示词。

## Output Requirements
- **禁止解释**: 绝不添加任何说明性文字（如"优化后的提示词如下："）。直接输出优化后的提示词本身。
- **Markdown格式**: 必须使用Markdown语法，确保结构清晰。`,
        isBuiltin: true
    }
];

// 缓存的模板列表
let cachedTemplates: Template[] | null = null;
let extensionContext: vscode.ExtensionContext | null = null;

/**
 * 初始化模板存储
 */
export function initTemplateStore(context: vscode.ExtensionContext): void {
    extensionContext = context;
    cachedTemplates = null;
    logger.info('TemplateStore initialized');
}

/**
 * 获取所有模板（内置 + 用户自定义）
 */
export function getAllTemplates(): Template[] {
    if (cachedTemplates) {
        return cachedTemplates;
    }

    // 获取用户自定义模板
    const customTemplates = getCustomTemplates();

    // 获取内置模板覆盖
    const overrides = getBuiltinOverrides();

    // 合并模板：内置模板（应用覆盖）+ 自定义模板
    const result: Template[] = [];

    for (const builtin of BUILTIN_TEMPLATES) {
        const override = overrides[builtin.id];
        if (override) {
            result.push({
                ...builtin,
                name: override.name || builtin.name,
                description: override.description || builtin.description,
                systemPrompt: override.systemPrompt || builtin.systemPrompt
            });
        } else {
            result.push({ ...builtin });
        }
    }

    result.push(...customTemplates);

    cachedTemplates = result;
    return result;
}

/**
 * 获取当前选中的模板
 */
export function getSelectedTemplate(): Template {
    const templates = getAllTemplates();
    const selectedId = getSelectedTemplateId();

    const found = templates.find(t => t.id === selectedId);
    return found || templates[0];
}

/**
 * 获取选中的模板 ID
 */
export function getSelectedTemplateId(): string {
    if (!extensionContext) {
        return 'basic';
    }
    return extensionContext.globalState.get<string>(STORAGE_KEYS.SELECTED_TEMPLATE_ID, 'basic');
}

/**
 * 设置选中的模板 ID
 */
export async function setSelectedTemplateId(id: string): Promise<void> {
    if (!extensionContext) {
        return;
    }
    await extensionContext.globalState.update(STORAGE_KEYS.SELECTED_TEMPLATE_ID, id);
}

/**
 * 获取用户自定义模板
 */
function getCustomTemplates(): Template[] {
    if (!extensionContext) {
        return [];
    }
    return extensionContext.globalState.get<Template[]>(STORAGE_KEYS.CUSTOM_TEMPLATES, []);
}

/**
 * 保存用户自定义模板
 */
async function saveCustomTemplates(templates: Template[]): Promise<void> {
    if (!extensionContext) {
        return;
    }
    await extensionContext.globalState.update(STORAGE_KEYS.CUSTOM_TEMPLATES, templates);
    cachedTemplates = null;
}

/**
 * 获取内置模板覆盖
 */
function getBuiltinOverrides(): Record<string, Partial<Template>> {
    if (!extensionContext) {
        return {};
    }
    return extensionContext.globalState.get<Record<string, Partial<Template>>>(STORAGE_KEYS.BUILTIN_OVERRIDES, {});
}

/**
 * 保存内置模板覆盖
 */
async function saveBuiltinOverrides(overrides: Record<string, Partial<Template>>): Promise<void> {
    if (!extensionContext) {
        return;
    }
    await extensionContext.globalState.update(STORAGE_KEYS.BUILTIN_OVERRIDES, overrides);
    cachedTemplates = null;
}

/**
 * 添加自定义模板
 */
export async function addCustomTemplate(template: Omit<Template, 'id' | 'isBuiltin'>): Promise<Template> {
    const id = `custom_${Date.now()}`;
    const newTemplate: Template = {
        ...template,
        id,
        isBuiltin: false
    };

    const templates = getCustomTemplates();
    templates.push(newTemplate);
    await saveCustomTemplates(templates);

    return newTemplate;
}

/**
 * 更新模板
 */
export async function updateTemplate(template: Template): Promise<void> {
    if (template.isBuiltin) {
        // 内置模板：保存到覆盖
        const overrides = getBuiltinOverrides();
        overrides[template.id] = {
            name: template.name,
            description: template.description,
            systemPrompt: template.systemPrompt
        };
        await saveBuiltinOverrides(overrides);
    } else {
        // 自定义模板：直接更新
        const templates = getCustomTemplates();
        const index = templates.findIndex(t => t.id === template.id);
        if (index !== -1) {
            templates[index] = template;
            await saveCustomTemplates(templates);
        }
    }
}

/**
 * 删除自定义模板
 */
export async function deleteTemplate(id: string): Promise<boolean> {
    const templates = getCustomTemplates();
    const index = templates.findIndex(t => t.id === id);

    if (index === -1) {
        return false;
    }

    templates.splice(index, 1);
    await saveCustomTemplates(templates);

    // 如果删除的是当前选中的模板，切换到默认模板
    if (getSelectedTemplateId() === id) {
        await setSelectedTemplateId('basic');
    }

    return true;
}

/**
 * 重置内置模板到默认
 */
export async function resetBuiltinTemplate(id: string): Promise<void> {
    const overrides = getBuiltinOverrides();
    delete overrides[id];
    await saveBuiltinOverrides(overrides);
}

/**
 * 获取模板用于 QuickPick
 */
export function getTemplatesForQuickPick(): vscode.QuickPickItem[] {
    const templates = getAllTemplates();
    const selectedId = getSelectedTemplateId();

    return templates.map(t => ({
        label: t.id === selectedId ? `$(check) ${t.name}` : t.name,
        description: t.isBuiltin ? '内置' : '自定义',
        detail: t.description,
        picked: t.id === selectedId
    }));
}

/**
 * 根据名称查找模板
 */
export function findTemplateByName(name: string): Template | undefined {
    const templates = getAllTemplates();
    // 移除前缀 $(check) 
    const cleanName = name.replace(/^\$\(check\)\s*/, '');
    return templates.find(t => t.name === cleanName);
}
