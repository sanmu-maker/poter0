/**
 * Poter 提示词优化器 - 配置管理器
 */

import * as vscode from 'vscode';
import {
  PoterConfiguration,
  APIConfiguration,
  ValidationResult,
  KeybindingConfiguration,
  WorkspaceConfiguration,
  UIConfiguration,
  BehaviorConfiguration
} from '../types';
import { DEFAULT_CONFIG } from './constants';

/**
 * 配置管理器接口
 */
export interface IConfigManager {
  /**
   * 获取 API 配置
   */
  getAPIConfig(): APIConfiguration;

  /**
   * 获取 API Key (异步)
   */
  getApiKey(): Promise<string>;

  /**
   * 设置 API Key (异步)
   */
  setApiKey(key: string): Promise<void>;

  /**
   * 获取系统提示词
   */
  getSystemPrompt(): string;

  /**
   * 获取快捷键配置
   */
  getKeybindings(): KeybindingConfiguration;

  /**
   * 获取工作区配置
   */
  getWorkspaceConfig(): WorkspaceConfiguration;

  /**
   * 获取行为配置
   */
  getBehaviorConfig(): BehaviorConfiguration;

  /**
   * 获取 UI 配置
   */
  getUIConfig(): UIConfiguration;

  /**
   * 获取完整配置
   */
  getFullConfig(): PoterConfiguration;

  /**
   * 保存配置
   */
  saveConfig(config: Partial<PoterConfiguration>): Promise<void>;

  /**
   * 验证配置
   */
  validateConfig(config?: Partial<PoterConfiguration>): ValidationResult;

  /**
   * 监听配置变化
   */
  onConfigChange(callback: (e: vscode.ConfigurationChangeEvent) => void): vscode.Disposable;
}

/**
 * 配置管理器实现
 */
export class ConfigManager implements IConfigManager {
  private static instance: ConfigManager;
  private context: vscode.ExtensionContext;
  private cachedApiKey: string = '';

  /**
   * 私有构造函数
   */
  private constructor(context: vscode.ExtensionContext) {
    this.context = context;
    // 初始化同步缓存的 API Key
    this.refreshApiKeyCache();
  }

  /**
   * 获取单例实例
   */
  public static getInstance(context?: vscode.ExtensionContext): ConfigManager {
    if (!ConfigManager.instance) {
      if (!context) {
        throw new Error('ConfigManager requires context for initialization');
      }
      ConfigManager.instance = new ConfigManager(context);
    }
    return ConfigManager.instance;
  }

  /**
   * 刷新 API Key 缓存
   */
  private async refreshApiKeyCache() {
    try {
      const key = await this.context.secrets.get('poter.apiKey');
      this.cachedApiKey = key || '';
    } catch (error) {
      console.error('Failed to retrieve API key from SecretStorage', error);
      this.cachedApiKey = '';
    }
  }

  /**
   * 获取 VSCode 配置对象
   */
  private getVSCodeConfig(): vscode.WorkspaceConfiguration {
    return vscode.workspace.getConfiguration('poter');
  }

  /**
   * 获取 API 配置
   * 注意：key 字段使用内存缓存的值，如果缓存未就绪可能是空字符串
   */
  public getAPIConfig(): APIConfiguration {
    const config = this.getVSCodeConfig();

    return {
      url: config.get<string>('api.baseUrl') || DEFAULT_CONFIG.api.url,
      key: this.cachedApiKey,
      model: config.get<string>('api.model') || DEFAULT_CONFIG.api.model,
      timeout: 30000
    };
  }

  /**
   * 获取 API Key (异步)
   */
  public async getApiKey(): Promise<string> {
    const key = await this.context.secrets.get('poter.apiKey');
    this.cachedApiKey = key || '';
    return this.cachedApiKey;
  }

  /**
   * 设置 API Key (异步)
   */
  public async setApiKey(key: string): Promise<void> {
    await this.context.secrets.store('poter.apiKey', key);
    this.cachedApiKey = key;
  }

  /**
   * 获取系统提示词
   * @deprecated 应该使用 TemplateStore 获取
   */
  public getSystemPrompt(): string {
    // 兼容旧逻辑，暂不移除，但建议迁移到 TemplateStore
    const config = this.getVSCodeConfig();
    return config.get<string>('prompts.system') || DEFAULT_CONFIG.prompts.system;
  }

  /**
   * 获取快捷键配置
   */
  public getKeybindings(): KeybindingConfiguration {
    return {
      optimize: DEFAULT_CONFIG.keybindings.optimize,
      cancel: DEFAULT_CONFIG.keybindings.cancel,
      undo: DEFAULT_CONFIG.keybindings.undo
    };
  }

  /**
   * 获取工作区配置
   */
  public getWorkspaceConfig(): WorkspaceConfiguration {
    const config = vscode.workspace.getConfiguration('poter.context');

    return {
      maxDepth: 3,
      maxFiles: config.get<number>('workspaceIndexMaxFiles') || DEFAULT_CONFIG.workspace.maxFiles,
      excludePatterns: config.get<string[]>('workspaceIndexExcludeGlobs') || DEFAULT_CONFIG.workspace.excludePatterns,
      enableWorkspaceIndex: config.get<boolean>('enableWorkspaceIndex') ?? DEFAULT_CONFIG.workspace.enableWorkspaceIndex
    };
  }

  /**
   * 获取行为配置
   */
  public getBehaviorConfig(): BehaviorConfiguration {
    const config = vscode.workspace.getConfiguration('poter.behavior');

    return {
      restoreClipboard: config.get<boolean>('restoreClipboard') ?? DEFAULT_CONFIG.behavior.restoreClipboard,
      enableUndo: config.get<boolean>('enableUndo') ?? DEFAULT_CONFIG.behavior.enableUndo,
      maxPromptChars: config.get<number>('maxPromptChars') || DEFAULT_CONFIG.behavior.maxPromptChars,
      terminalScope: config.get<'all' | 'terminalOnly' | 'disableTerminal'>('terminalScope') || DEFAULT_CONFIG.behavior.terminalScope
    };
  }

  /**
   * 获取 UI 配置
   */
  public getUIConfig(): UIConfiguration {
    const config = vscode.workspace.getConfiguration('poter.ui');

    return {
      showSuccessMessage: config.get<boolean>('enableNotifications') || false,
      showLoadingIndicator: true
    };
  }

  /**
   * 获取完整配置
   */
  public getFullConfig(): PoterConfiguration {
    return {
      api: this.getAPIConfig(),
      prompts: {
        system: this.getSystemPrompt()
      },
      keybindings: this.getKeybindings(),
      behavior: this.getBehaviorConfig(),
      workspace: this.getWorkspaceConfig(),
      ui: this.getUIConfig()
    };
  }

  /**
   * 保存配置
   */
  public async saveConfig(config: Partial<PoterConfiguration>): Promise<void> {
    const vscodeConfig = this.getVSCodeConfig();

    // 保存 API 配置
    if (config.api) {
      if (config.api.url !== undefined) {
        await vscodeConfig.update('api.baseUrl', config.api.url, vscode.ConfigurationTarget.Global);
      }
      if (config.api.model !== undefined) {
        await vscodeConfig.update('api.model', config.api.model, vscode.ConfigurationTarget.Global);
      }
      if (config.api.key !== undefined) {
        await this.setApiKey(config.api.key);
      }
    }

    // 保存提示词配置 (如果还在使用)
    if (config.prompts) {
      if (config.prompts.system !== undefined) {
        // Warning: This setting might be deprecated by templates
        await vscodeConfig.update('prompts.system', config.prompts.system, vscode.ConfigurationTarget.Global);
      }
    }

    // 保存工作区配置
    if (config.workspace) {
      const contextConfig = vscode.workspace.getConfiguration('poter.context');
      if (config.workspace.maxFiles !== undefined) {
        await contextConfig.update('workspaceIndexMaxFiles', config.workspace.maxFiles, vscode.ConfigurationTarget.Global);
      }
      if (config.workspace.excludePatterns !== undefined) {
        await contextConfig.update('workspaceIndexExcludeGlobs', config.workspace.excludePatterns, vscode.ConfigurationTarget.Global);
      }
    }

    // 保存 UI 配置
    if (config.ui) {
      const uiConfig = vscode.workspace.getConfiguration('poter.ui');
      if (config.ui.showSuccessMessage !== undefined) {
        await uiConfig.update('enableNotifications', config.ui.showSuccessMessage, vscode.ConfigurationTarget.Global);
      }
    }
  }

  /**
   * 验证配置
   */
  public validateConfig(config?: Partial<PoterConfiguration>): ValidationResult {
    const errors: string[] = [];

    // 如果没有提供配置，使用当前配置
    const configToValidate = config || this.getFullConfig();

    // 验证 API 配置
    if (configToValidate.api) {
      const api = configToValidate.api;

      // 验证 API Key
      if (!api.key || api.key.trim() === '') {
        errors.push('API Key 不能为空');
      }

      // 验证 API URL
      if (!api.url || api.url.trim() === '') {
        errors.push('API URL 不能为空');
      } else {
        try {
          new URL(api.url);
        } catch (e) {
          errors.push('API URL 格式无效');
        }
      }

      // 验证模型名称
      if (!api.model || api.model.trim() === '') {
        errors.push('模型名称不能为空');
      }

      // 验证超时设置
      if (api.timeout !== undefined && api.timeout <= 0) {
        errors.push('API 请求超时时间必须大于 0');
      }
    }

    // 验证工作区配置
    if (configToValidate.workspace) {
      const workspace = configToValidate.workspace;

      if (workspace.maxFiles !== undefined && (workspace.maxFiles < 1 || workspace.maxFiles > 5000)) {
        errors.push('最大文件数必须在 1 到 5000 之间');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 监听配置变化
   */
  public onConfigChange(callback: (e: vscode.ConfigurationChangeEvent) => void): vscode.Disposable {
    return vscode.workspace.onDidChangeConfiguration((e) => {
      // 只在 poter 配置变化时触发回调
      if (e.affectsConfiguration('poter')) {
        // 如果是 API Key 变化 (虽然 SecretStorage 变化不会触发这个，但其他配置会)
        // 我们可以借此机会刷新一下缓存，虽然 SecretStorage 有自己的监听器
        this.refreshApiKeyCache();
        callback(e);
      }
    });
  }
}
