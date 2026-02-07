/**
 * Poter 提示词优化器 - 配置面板
 */

import * as vscode from 'vscode';
import { ConfigManager } from '../utils/config-manager';
import { AIClient } from '../utils/ai-client';
import { PoterConfiguration } from '../types';

/**
 * 配置面板接口
 */
export interface IConfigPanel {
  /**
   * 显示配置面板
   */
  show(): void;

  /**
   * 隐藏配置面板
   */
  hide(): void;

  /**
   * 处理来自 Webview 的消息
   */
  handleMessage(message: WebviewMessage): void;
}

/**
 * Webview 消息接口
 */
export interface WebviewMessage {
  command: 'saveConfig' | 'testConnection' | 'getConfig';
  data?: any;
}

/**
 * 配置面板实现
 */
export class ConfigPanel implements IConfigPanel {
  private panel: vscode.WebviewPanel | undefined;
  private configManager: ConfigManager;
  private disposables: vscode.Disposable[] = [];

  /**
   * 构造函数
   * @param _context 扩展上下文（保留用于未来扩展）
   * @param configManager 配置管理器
   */
  constructor(
    _context: vscode.ExtensionContext,
    configManager?: ConfigManager
  ) {
    this.configManager = configManager || ConfigManager.getInstance();
  }

  /**
   * 显示配置面板
   */
  public show(): void {
    // 如果面板已存在，直接显示
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.One);
      return;
    }

    // 创建新的 Webview 面板
    this.panel = vscode.window.createWebviewPanel(
      'poterConfig',
      'Poter 配置',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true
      }
    );

    // 设置 HTML 内容
    this.panel.webview.html = this.getHtmlContent();

    // 监听消息
    this.panel.webview.onDidReceiveMessage(
      (message) => this.handleMessage(message),
      undefined,
      this.disposables
    );

    // 监听面板关闭事件
    this.panel.onDidDispose(
      () => {
        this.panel = undefined;
        this.disposables.forEach(d => d.dispose());
        this.disposables = [];
      },
      undefined,
      this.disposables
    );

    // 发送当前配置到 Webview
    this.sendConfigToWebview();
  }

  /**
   * 隐藏配置面板
   */
  public hide(): void {
    if (this.panel) {
      this.panel.dispose();
      this.panel = undefined;
    }
  }

  /**
   * 处理来自 Webview 的消息
   */
  public async handleMessage(message: WebviewMessage): Promise<void> {
    switch (message.command) {
      case 'getConfig':
        this.sendConfigToWebview();
        break;

      case 'saveConfig':
        await this.handleSaveConfig(message.data);
        break;

      case 'testConnection':
        await this.handleTestConnection();
        break;
    }
  }

  /**
   * 发送配置到 Webview
   */
  private sendConfigToWebview(): void {
    if (!this.panel) {
      return;
    }

    const config = this.configManager.getFullConfig();
    this.panel.webview.postMessage({
      command: 'loadConfig',
      data: config
    });
  }

  /**
   * 处理保存配置
   */
  private async handleSaveConfig(config: Partial<PoterConfiguration>): Promise<void> {
    try {
      // 验证配置
      const validation = this.configManager.validateConfig(config);

      if (!validation.valid) {
        // 发送验证错误到 Webview
        this.panel?.webview.postMessage({
          command: 'validationError',
          data: { errors: validation.errors }
        });
        return;
      }

      // 保存配置
      await this.configManager.saveConfig(config);

      // 发送成功消息到 Webview
      this.panel?.webview.postMessage({
        command: 'saveSuccess',
        data: { message: '配置保存成功' }
      });

      // 显示成功提示
      vscode.window.showInformationMessage('Poter 配置已保存');
    } catch (error) {
      // 发送错误消息到 Webview
      this.panel?.webview.postMessage({
        command: 'saveError',
        data: { message: error instanceof Error ? error.message : '保存配置失败' }
      });

      vscode.window.showErrorMessage(`保存配置失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 处理连接测试
   */
  private async handleTestConnection(): Promise<void> {
    try {
      // 获取当前 API 配置
      const apiConfig = this.configManager.getAPIConfig();

      // 创建 AI 客户端并测试连接
      const client = new AIClient(apiConfig);
      const result = await client.testConnection();

      // 发送测试结果到 Webview
      this.panel?.webview.postMessage({
        command: 'testResult',
        data: result
      });

      // 显示测试结果
      if (result.success) {
        vscode.window.showInformationMessage(`连接成功 (延迟: ${result.latency}ms)`);
      } else {
        vscode.window.showWarningMessage(`连接失败: ${result.message}`);
      }
    } catch (error) {
      // 发送错误消息到 Webview
      this.panel?.webview.postMessage({
        command: 'testError',
        data: { message: error instanceof Error ? error.message : '测试连接失败' }
      });

      vscode.window.showErrorMessage(`测试连接失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 获取 HTML 内容
   */
  private getHtmlContent(): string {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Poter 配置</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    
    body {
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-foreground);
      background-color: var(--vscode-editor-background);
      padding: 20px;
      line-height: 1.6;
    }
    
    .container {
      max-width: 800px;
      margin: 0 auto;
    }
    
    h1 {
      font-size: 24px;
      margin-bottom: 20px;
      color: var(--vscode-foreground);
    }
    
    h2 {
      font-size: 18px;
      margin-top: 30px;
      margin-bottom: 15px;
      color: var(--vscode-foreground);
      border-bottom: 1px solid var(--vscode-panel-border);
      padding-bottom: 8px;
    }
    
    .form-group {
      margin-bottom: 20px;
    }
    
    label {
      display: block;
      margin-bottom: 6px;
      font-weight: 500;
      color: var(--vscode-foreground);
    }
    
    input[type="text"],
    input[type="password"],
    input[type="number"],
    textarea {
      width: 100%;
      padding: 8px 12px;
      background-color: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border: 1px solid var(--vscode-input-border);
      border-radius: 2px;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
    }
    
    input[type="text"]:focus,
    input[type="password"]:focus,
    input[type="number"]:focus,
    textarea:focus {
      outline: 1px solid var(--vscode-focusBorder);
      border-color: var(--vscode-focusBorder);
    }
    
    textarea {
      min-height: 120px;
      resize: vertical;
      font-family: var(--vscode-editor-font-family);
    }
    
    .textarea-large {
      min-height: 200px;
    }
    
    .description {
      font-size: 12px;
      color: var(--vscode-descriptionForeground);
      margin-top: 4px;
    }
    
    .button-group {
      display: flex;
      gap: 10px;
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1px solid var(--vscode-panel-border);
    }
    
    button {
      padding: 8px 16px;
      background-color: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      border-radius: 2px;
      cursor: pointer;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      font-weight: 500;
    }
    
    button:hover {
      background-color: var(--vscode-button-hoverBackground);
    }
    
    button:active {
      opacity: 0.8;
    }
    
    button.secondary {
      background-color: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }
    
    button.secondary:hover {
      background-color: var(--vscode-button-secondaryHoverBackground);
    }
    
    .message {
      padding: 12px;
      margin-bottom: 20px;
      border-radius: 2px;
      display: none;
    }
    
    .message.show {
      display: block;
    }
    
    .message.success {
      background-color: var(--vscode-inputValidation-infoBackground);
      border: 1px solid var(--vscode-inputValidation-infoBorder);
      color: var(--vscode-foreground);
    }
    
    .message.error {
      background-color: var(--vscode-inputValidation-errorBackground);
      border: 1px solid var(--vscode-inputValidation-errorBorder);
      color: var(--vscode-foreground);
    }
    
    .message.warning {
      background-color: var(--vscode-inputValidation-warningBackground);
      border: 1px solid var(--vscode-inputValidation-warningBorder);
      color: var(--vscode-foreground);
    }
    
    .loading {
      display: none;
      margin-left: 10px;
    }
    
    .loading.show {
      display: inline-block;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>Poter 配置</h1>
    
    <div id="message" class="message"></div>
    
    <form id="configForm">
      <!-- API 配置 -->
      <h2>API 配置</h2>
      
      <div class="form-group">
        <label for="apiUrl">API 地址</label>
        <input type="text" id="apiUrl" name="apiUrl" placeholder="https://api.openai.com/v1" required>
        <div class="description">AI API 基础 URL（会自动添加 /chat/completions，支持 OpenAI 兼容格式）</div>
      </div>
      
      <div class="form-group">
        <label for="apiKey">API 密钥</label>
        <input type="password" id="apiKey" name="apiKey" placeholder="sk-..." required>
        <div class="description">您的 API 密钥（将安全存储）</div>
      </div>
      
      <div class="form-group">
        <label for="apiModel">模型名称</label>
        <input type="text" id="apiModel" name="apiModel" placeholder="gpt-4" required>
        <div class="description">要使用的 AI 模型名称</div>
      </div>
      
      <div class="form-group">
        <label for="apiTimeout">请求超时（毫秒）</label>
        <input type="number" id="apiTimeout" name="apiTimeout" min="1000" max="300000" step="1000" value="30000">
        <div class="description">API 请求超时时间（1000-300000 毫秒）</div>
      </div>
      
      <!-- 提示词配置 -->
      <h2>提示词配置</h2>
      
      <div class="form-group">
        <label for="systemPrompt">系统提示词</label>
        <textarea id="systemPrompt" name="systemPrompt" class="textarea-large" required></textarea>
        <div class="description">定义 AI 优化任务的基础指令</div>
      </div>
      
      <!-- 工作区配置 -->
      <h2>工作区配置</h2>
      
      <div class="form-group">
        <label for="maxDepth">最大遍历深度</label>
        <input type="number" id="maxDepth" name="maxDepth" min="1" max="10" value="3">
        <div class="description">目录结构遍历的最大深度（1-10）</div>
      </div>
      
      <div class="form-group">
        <label for="maxFiles">最大文件数量</label>
        <input type="number" id="maxFiles" name="maxFiles" min="1" max="1000" value="100">
        <div class="description">目录结构包含的最大文件数量（1-1000）</div>
      </div>
      
      <div class="form-group">
        <label for="excludePatterns">排除模式（每行一个）</label>
        <textarea id="excludePatterns" name="excludePatterns"></textarea>
        <div class="description">要排除的目录或文件模式，例如：node_modules、.git</div>
      </div>
      
      <!-- 按钮组 -->
      <div class="button-group">
        <button type="submit" id="saveButton">保存配置</button>
        <button type="button" id="testButton" class="secondary">测试连接</button>
        <span class="loading" id="loading">处理中...</span>
      </div>
    </form>
  </div>
  
  <script>
    (function() {
      const vscode = acquireVsCodeApi();
      
      // 获取表单元素
      const form = document.getElementById('configForm');
      const saveButton = document.getElementById('saveButton');
      const testButton = document.getElementById('testButton');
      const loading = document.getElementById('loading');
      const messageDiv = document.getElementById('message');
      
      // 显示消息
      function showMessage(text, type = 'success') {
        messageDiv.textContent = text;
        messageDiv.className = 'message show ' + type;
        setTimeout(() => {
          messageDiv.className = 'message';
        }, 5000);
      }
      
      // 显示加载状态
      function setLoading(isLoading) {
        if (isLoading) {
          loading.classList.add('show');
          saveButton.disabled = true;
          testButton.disabled = true;
        } else {
          loading.classList.remove('show');
          saveButton.disabled = false;
          testButton.disabled = false;
        }
      }
      
      // 加载配置到表单
      function loadConfigToForm(config) {
        document.getElementById('apiUrl').value = config.api.url || '';
        document.getElementById('apiKey').value = config.api.key || '';
        document.getElementById('apiModel').value = config.api.model || '';
        document.getElementById('apiTimeout').value = config.api.timeout || 30000;
        
        document.getElementById('systemPrompt').value = config.prompts.system || '';
        
        document.getElementById('maxDepth').value = config.workspace.maxDepth || 3;
        document.getElementById('maxFiles').value = config.workspace.maxFiles || 100;
        document.getElementById('excludePatterns').value = (config.workspace.excludePatterns || []).join('\\n');
      }
      
      // 从表单获取配置
      function getConfigFromForm() {
        const excludePatternsText = document.getElementById('excludePatterns').value;
        const excludePatterns = excludePatternsText
          .split('\\n')
          .map(p => p.trim())
          .filter(p => p.length > 0);
        
        return {
          api: {
            url: document.getElementById('apiUrl').value.trim(),
            key: document.getElementById('apiKey').value.trim(),
            model: document.getElementById('apiModel').value.trim(),
            timeout: parseInt(document.getElementById('apiTimeout').value, 10)
          },
          prompts: {
            system: document.getElementById('systemPrompt').value.trim()
          },
          workspace: {
            maxDepth: parseInt(document.getElementById('maxDepth').value, 10),
            maxFiles: parseInt(document.getElementById('maxFiles').value, 10),
            excludePatterns: excludePatterns
          }
        };
      }
      
      // 保存配置
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const config = getConfigFromForm();
        setLoading(true);
        
        vscode.postMessage({
          command: 'saveConfig',
          data: config
        });
      });
      
      // 测试连接
      testButton.addEventListener('click', () => {
        setLoading(true);
        
        vscode.postMessage({
          command: 'testConnection'
        });
      });
      
      // 监听来自扩展的消息
      window.addEventListener('message', (event) => {
        const message = event.data;
        
        switch (message.command) {
          case 'loadConfig':
            loadConfigToForm(message.data);
            break;
            
          case 'saveSuccess':
            setLoading(false);
            showMessage(message.data.message, 'success');
            break;
            
          case 'saveError':
            setLoading(false);
            showMessage(message.data.message, 'error');
            break;
            
          case 'validationError':
            setLoading(false);
            showMessage('配置验证失败：' + message.data.errors.join('；'), 'error');
            break;
            
          case 'testResult':
            setLoading(false);
            if (message.data.success) {
              showMessage('连接成功（延迟：' + message.data.latency + 'ms）', 'success');
            } else {
              showMessage('连接失败：' + message.data.message, 'warning');
            }
            break;
            
          case 'testError':
            setLoading(false);
            showMessage('测试失败：' + message.data.message, 'error');
            break;
        }
      });
      
      // 页面加载时请求配置
      vscode.postMessage({ command: 'getConfig' });
    })();
  </script>
</body>
</html>`;
  }
}

