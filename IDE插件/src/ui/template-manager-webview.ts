import * as vscode from 'vscode';

import { APIConfiguration } from '../types';
import * as TemplateStore from '../templates/template-store';
import { logger } from '../utils/logger';
import { AIClient } from '../utils/ai-client';
import { WorkspaceAnalyzer } from '../utils/workspace-analyzer';

/**
 * 模板管理面板 Webview
 * 负责管理 Webview 生命周期和消息通信
 */
export class TemplateManagerPanel {
    public static currentPanel: TemplateManagerPanel | undefined;
    public static readonly viewType = 'poterTemplateManager';

    private readonly _panel: vscode.WebviewPanel;
    private readonly _context: vscode.ExtensionContext;
    private _disposables: vscode.Disposable[] = [];
    private _isDisposed = false;

    public static createOrShow(extensionUri: vscode.Uri, context: vscode.ExtensionContext) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        // 如果面板已存在，显示它
        if (TemplateManagerPanel.currentPanel) {
            TemplateManagerPanel.currentPanel._panel.reveal(column);
            return;
        }

        // 否则创建新的面板
        const panel = vscode.window.createWebviewPanel(
            TemplateManagerPanel.viewType,
            'Poter 配置',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'media')],
                retainContextWhenHidden: true
            }
        );

        TemplateManagerPanel.currentPanel = new TemplateManagerPanel(panel, context);
    }

    private constructor(panel: vscode.WebviewPanel, context: vscode.ExtensionContext) {
        this._panel = panel;
        this._context = context;

        // 设置 Webview 内容
        this._panel.webview.html = this._getWebviewContent();

        // 监听面板关闭
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        // 监听 Webview 消息
        this._panel.webview.onDidReceiveMessage(
            message => this._handleMessage(message),
            null,
            this._disposables
        );

        // 发送初始数据
        this.sendInitialData();
    }

    public dispose() {
        if (this._isDisposed) {
            return;
        }
        this._isDisposed = true;
        TemplateManagerPanel.currentPanel = undefined;

        this._panel.dispose();

        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) {
                x.dispose();
            }
        }
    }

    private async _handleMessage(message: any) {
        try {
            switch (message.command) {
                case 'getInitialData':
                    await this.sendInitialData();
                    break;
                case 'saveApiConfig':
                    await this._handleSaveApiConfig(message);
                    break;
                case 'testApi':
                    await this._handleTestApi(message);
                    break;
                case 'selectTemplate':
                    await TemplateStore.setSelectedTemplateId(message.id);
                    await this.sendTemplates();
                    break;
                case 'saveTemplate':
                    await TemplateStore.updateTemplate(message.template);
                    await this.sendTemplates();
                    break;
                case 'deleteTemplate': {
                    const id = String(message.id || '');
                    const template = TemplateStore.getAllTemplates().find(t => t.id === id);
                    const templateName = template?.name || id;

                    const confirmDelete = await vscode.window.showWarningMessage(
                        `确定要删除模板 "${templateName}" 吗？此操作不可恢复。`,
                        { modal: true },
                        '删除'
                    );

                    if (confirmDelete !== '删除') {
                        return;
                    }

                    const deleted = await TemplateStore.deleteTemplate(id);
                    if (!deleted) {
                        vscode.window.showErrorMessage('删除失败：模板不存在或不可删除');
                    } else {
                        vscode.window.showInformationMessage(`已删除模板: ${templateName}`);
                    }

                    await this.sendTemplates();
                    break;
                }
                case 'resetBuiltin':
                    await TemplateStore.resetBuiltinTemplate(message.id);
                    await this.sendTemplates();
                    break;
                case 'addNew':
                    await TemplateStore.addCustomTemplate(message.template);
                    await this.sendTemplates();
                    break;
                case 'clearConfig':
                    await TemplateStore.setSelectedTemplateId('basic');
                    vscode.window.showInformationMessage('配置已清除');
                    await this.sendInitialData();
                    break;
                case 'showLogs':
                    // navigate to logs?
                    break;
                case 'openSettings':
                    vscode.commands.executeCommand('workbench.action.openSettings', 'poter');
                    break;
                case 'saveWorkspaceIndexConfig':
                    await this._handleSaveWorkspaceIndexConfig(message);
                    break;
                case 'refreshWorkspaceIndex':
                    await this._handleRefreshWorkspaceIndex();
                    break;
            }
        } catch (e) {
            const err = e instanceof Error ? e : new Error(String(e));
            logger.error(`Error handling message: ${message.command}`, err);
            vscode.window.showErrorMessage(`操作失败: ${err.message}`);
        }
    }

    private async sendInitialData() {
        const apiConfig = vscode.workspace.getConfiguration('poter.api');
        const contextConfig = vscode.workspace.getConfiguration('poter.context');
        const apiKey = await this._context.secrets.get('poter.apiKey');

        await this.sendTemplates();

        this._panel.webview.postMessage({
            command: 'initialData',
            data: {
                apiBaseUrl: apiConfig.get('baseUrl'),
                apiModel: apiConfig.get('model'),
                apiKeySet: !!apiKey,
                templates: TemplateStore.getAllTemplates(),
                selectedTemplateId: TemplateStore.getSelectedTemplateId(),
                enableWorkspaceIndex: contextConfig.get('enableWorkspaceIndex'),
                workspaceIndexMaxFiles: contextConfig.get('workspaceIndexMaxFiles'),
                workspaceIndexMaxChars: contextConfig.get('workspaceIndexMaxChars'),
            }
        });
    }

    private async sendTemplates() {
        this._panel.webview.postMessage({
            command: 'updateTemplates',
            templates: TemplateStore.getAllTemplates(),
            selectedId: TemplateStore.getSelectedTemplateId()
        });
    }

    private async _handleSaveApiConfig(message: any) {
        const config = vscode.workspace.getConfiguration('poter.api');
        await config.update('baseUrl', message.baseUrl, vscode.ConfigurationTarget.Global);
        await config.update('model', message.model, vscode.ConfigurationTarget.Global);

        if (message.apiKey) {
            await this._context.secrets.store('poter.apiKey', message.apiKey);
        }

        this._panel.webview.postMessage({ command: 'saveResult', success: true });
        await this.sendInitialData();
    }

    private async _handleTestApi(message: any) {
        try {
            let apiKey = message.apiKey;
            if (!apiKey) {
                apiKey = await this._context.secrets.get('poter.apiKey');
            }

            if (!apiKey) {
                this._panel.webview.postMessage({
                    command: 'testApiResult',
                    success: false,
                    message: '请先配置 API Key'
                });
                return;
            }

            const config: APIConfiguration = {
                url: message.baseUrl,
                key: apiKey,
                model: message.model,
                timeout: 30000
            };

            const client = new AIClient(config);
            const result = await client.testConnection();

            this._panel.webview.postMessage({
                command: 'testApiResult',
                success: result.success,
                message: result.message,
                latency: result.latency
            });

        } catch (error) {
            const err = error instanceof Error ? error : new Error(String(error));
            logger.error('API Test Error', err);
            this._panel.webview.postMessage({
                command: 'testApiResult',
                success: false,
                message: `测试失败: ${err.message}`
            });
        }
    }

    private async _handleSaveWorkspaceIndexConfig(message: any): Promise<void> {
        const config = vscode.workspace.getConfiguration('poter.context');
        await config.update('enableWorkspaceIndex', message.enableWorkspaceIndex, vscode.ConfigurationTarget.Global);
        await config.update('workspaceIndexMaxFiles', message.workspaceIndexMaxFiles, vscode.ConfigurationTarget.Global);
        await config.update('workspaceIndexMaxChars', message.workspaceIndexMaxChars, vscode.ConfigurationTarget.Global);
        
        vscode.window.showInformationMessage('工作区索引设置已保存');
        await this.sendInitialData();
    }

    private async _handleRefreshWorkspaceIndex(): Promise<void> {
        try {
            const config = vscode.workspace.getConfiguration('poter.context');
            const maxFiles = config.get<number>('workspaceIndexMaxFiles') || 2000;
            
            const analyzer = new WorkspaceAnalyzer({
                maxDepth: 3,
                maxFiles: maxFiles,
                excludePatterns: ['node_modules', '.git', 'dist', 'build', 'out', '.vscode']
            });
            
            const structure = await analyzer.getWorkspaceStructure();
            
            this._panel.webview.postMessage({
                command: 'workspaceIndexRefreshed',
                success: true,
                structure: structure || '工作区为空或无文件'
            });
        } catch (error) {
            const err = error instanceof Error ? error : new Error(String(error));
            this._panel.webview.postMessage({
                command: 'workspaceIndexRefreshed',
                success: false,
                error: `获取索引失败: ${err.message}`
            });
        }
    }

    private _getWebviewContent() {
        return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Poter 配置</title>
    <style>
        :root {
            --bg-primary: #1e1e1e;
            --bg-secondary: #252526;
            --bg-tertiary: #2d2d30;
            --bg-hover: #3c3c3c;
            --text-primary: #cccccc;
            --text-secondary: #9d9d9d;
            --text-muted: #6d6d6d;
            --accent: #10a37f;
            --accent-hover: #0d8f6f;
            --border: #3c3c3c;
            --danger: #f44336;
            --warning: #ff9800;
            --success: #4caf50;
        }
        
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: var(--bg-primary);
            color: var(--text-primary);
            padding: 0;
            min-height: 100vh;
            font-size: 13px;
        }
        
        .container {
            max-width: 900px;
            margin: 0 auto;
            padding: 24px;
        }
        
        .header {
            margin-bottom: 24px;
            border-bottom: 1px solid var(--border);
            padding-bottom: 16px;
        }
        
        .header h1 {
            font-size: 20px;
            font-weight: 600;
            margin-bottom: 6px;
        }
        
        .header p {
            color: var(--text-secondary);
            font-size: 13px;
        }
        
        /* 导航标签 */
        .tabs {
            display: flex;
            gap: 4px;
            margin-bottom: 24px;
            border-bottom: 1px solid var(--border);
            padding-bottom: 0;
        }
        
        .tab {
            padding: 10px 16px;
            background: transparent;
            border: none;
            color: var(--text-secondary);
            cursor: pointer;
            font-size: 13px;
            border-bottom: 2px solid transparent;
            margin-bottom: -1px;
            transition: all 0.2s;
        }
        
        .tab:hover {
            color: var(--text-primary);
        }
        
        .tab.active {
            color: var(--accent);
            border-bottom-color: var(--accent);
        }
        
        /* 面板区域 */
        .panel { display: none; }
        .panel.active { display: block; }
        
        /* 区块 */
        .section {
            background: var(--bg-secondary);
            border: 1px solid var(--border);
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 16px;
        }
        
        .section-title {
            font-size: 14px;
            font-weight: 600;
            margin-bottom: 16px;
            color: var(--text-primary);
        }
        
        .section-desc {
            color: var(--text-secondary);
            font-size: 12px;
            margin-bottom: 16px;
        }
        
        /* 表单 */
        .form-group {
            margin-bottom: 16px;
        }
        
        .form-label {
            display: block;
            font-size: 12px;
            font-weight: 500;
            margin-bottom: 6px;
            color: var(--text-primary);
        }
        
        .form-hint {
            font-size: 11px;
            color: var(--text-muted);
            margin-bottom: 6px;
        }
        
        .form-input, .form-select, .form-textarea {
            width: 100%;
            padding: 8px 12px;
            background: var(--bg-tertiary);
            border: 1px solid var(--border);
            border-radius: 6px;
            color: var(--text-primary);
            font-size: 13px;
        }
        
        .form-input:focus, .form-select:focus, .form-textarea:focus {
            outline: none;
            border-color: var(--accent);
        }
        
        .form-textarea {
            min-height: 200px;
            resize: vertical;
            font-family: 'Consolas', 'Monaco', monospace;
            line-height: 1.5;
        }
        
        .form-row {
            display: flex;
            gap: 12px;
        }
        
        .form-row .form-group {
            flex: 1;
        }
        
        /* 按钮 */
        .btn {
            padding: 8px 16px;
            border-radius: 6px;
            border: none;
            cursor: pointer;
            font-size: 13px;
            font-weight: 500;
            transition: background 0.2s;
        }
        
        .btn-primary {
            background: var(--accent);
            color: white;
        }
        
        .btn-primary:hover {
            background: var(--accent-hover);
        }
        
        .btn-secondary {
            background: var(--bg-tertiary);
            color: var(--text-primary);
            border: 1px solid var(--border);
        }
        
        .btn-secondary:hover {
            background: var(--bg-hover);
        }
        
        .btn-danger {
            background: var(--danger);
            color: white;
        }
        
        .btn-danger:hover {
            background: #d32f2f;
        }
        
        .btn-group {
            display: flex;
            gap: 8px;
            margin-top: 16px;
        }
        
        /* 状态徽章 */
        .badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 4px;
            font-size: 11px;
            font-weight: 500;
        }
        
        .badge-success {
            background: rgba(76, 175, 80, 0.2);
            color: var(--success);
        }
        
        .badge-warning {
            background: rgba(255, 152, 0, 0.2);
            color: var(--warning);
        }
        
        /* 说明卡片 */
        .guide-cards {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 12px;
        }
        
        .guide-card {
            background: var(--bg-tertiary);
            border-radius: 8px;
            padding: 16px;
        }
        
        .guide-card-title {
            font-weight: 600;
            margin-bottom: 6px;
            color: var(--accent);
        }
        
        .guide-card-desc {
            color: var(--text-secondary);
            font-size: 12px;
            line-height: 1.5;
        }
        
        /* 模板管理布局 */
        .template-layout {
            display: flex;
            gap: 16px;
        }
        
        .template-sidebar {
            width: 220px;
            flex-shrink: 0;
        }
        
        .template-main {
            flex: 1;
            min-width: 0;
        }
        
        .template-list {
            border: 1px solid var(--border);
            border-radius: 8px;
            max-height: 400px;
            overflow-y: auto;
        }
        
        .template-item {
            padding: 12px;
            cursor: pointer;
            border-bottom: 1px solid var(--border);
            transition: background 0.2s;
        }
        
        .template-item:last-child { border-bottom: none; }
        .template-item:hover { background: var(--bg-tertiary); }
        .template-item.active {
            background: rgba(16, 163, 127, 0.15);
            border-left: 3px solid var(--accent);
        }
        
        .template-item-title {
            font-size: 13px;
            font-weight: 500;
            margin-bottom: 4px;
        }
        
        .template-item-meta {
            font-size: 11px;
            color: var(--text-secondary);
        }
        
        .template-item-badge {
            display: inline-block;
            padding: 2px 6px;
            background: var(--bg-tertiary);
            border-radius: 4px;
            font-size: 10px;
            margin-right: 4px;
        }
        
        .template-item-badge.current {
            background: var(--accent);
            color: white;
        }
        
        /* 快捷键网格 */
        .hotkey-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 12px;
        }
        
        .hotkey-item {
            background: var(--bg-tertiary);
            border-radius: 8px;
            padding: 12px;
        }
        
        .hotkey-label {
            font-size: 12px;
            color: var(--text-secondary);
            margin-bottom: 4px;
        }
        
        .hotkey-value {
            font-family: 'Consolas', monospace;
            font-size: 13px;
            color: var(--accent);
        }
        
        /* 分隔线 */
        .section-divider {
            height: 1px;
            background: var(--border);
            margin: 20px 0;
        }
        
        /* 代码块 */
        .code-block {
            background: var(--bg-tertiary);
            border: 1px solid var(--border);
            border-radius: 6px;
            padding: 12px;
            font-family: 'Consolas', 'Monaco', monospace;
            font-size: 12px;
            line-height: 1.5;
            color: var(--text-primary);
            overflow: auto;
            max-height: 400px;
            white-space: pre-wrap;
            word-break: break-all;
        }
        
        /* 工作区索引预览 */
        .workspace-index-preview {
            margin-top: 16px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>Poter 配置</h1>
            <p>管理 API、模板、系统提示词与快捷键</p>
        </div>
        
        <div class="tabs">
            <button class="tab active" data-tab="guide">说明</button>
            <button class="tab" data-tab="api">API</button>
            <button class="tab" data-tab="template">模板</button>
            <button class="tab" data-tab="templateManager">管理系统提示词</button>
            <button class="tab" data-tab="advanced">高级</button>
        </div>
        
        <!-- 说明面板 -->
        <div class="panel active" id="panel-guide">
            <div class="section">
                <div class="section-title">使用说明</div>
                <div class="guide-cards">
                    <div class="guide-card">
                        <div class="guide-card-title">开始优化</div>
                        <div class="guide-card-desc">在输入框中按 <code>Ctrl+Alt+P</code>，或点击状态栏的星芒图标。优化过程中再次点击可停止。</div>
                    </div>
                    <div class="guide-card">
                        <div class="guide-card-title">撤销上次优化</div>
                        <div class="guide-card-desc">使用快捷键 <code>Ctrl+Alt+Q</code> (macOS: <code>Cmd+Alt+Q</code>)，或命令 "Poter: 撤销"。</div>
                    </div>
                    <div class="guide-card">
                        <div class="guide-card-title">选择模板</div>
                        <div class="guide-card-desc">在"模板"标签页切换，或使用命令 "Poter: 选择模板"。需要编辑模板内容可进入"管理系统提示词"。</div>
                    </div>
                </div>
            </div>
            
            <div class="section">
                <div class="section-title">当前状态</div>
                <div class="form-group">
                    <span class="form-label">API 状态：</span>
                    <span class="badge" id="api-status-badge">检查中...</span>
                </div>
                <div class="form-group">
                    <span class="form-label">当前模板：</span>
                    <span id="current-template-name">-</span>
                </div>
            </div>
        </div>
        
        <!-- API 面板 -->
        <div class="panel" id="panel-api">
            <div class="section">
                <div class="section-title">API 配置</div>
                <div class="section-desc">配置用于优化提示词的 AI API 服务。支持 OpenAI 及兼容接口（如 DeepSeek、Azure OpenAI）。</div>
                
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">API Base URL</label>
                        <div class="form-hint">API 服务的基础地址</div>
                        <input type="text" class="form-input" id="api-baseUrl" placeholder="https://api.openai.com">
                    </div>
                    <div class="form-group">
                        <label class="form-label">模型</label>
                        <div class="form-hint">要使用的模型名称</div>
                        <input type="text" class="form-input" id="api-model" placeholder="gpt-4o">
                    </div>
                </div>
                
                <div class="form-group">
                    <label class="form-label">API Key</label>
                    <div class="form-hint">留空表示不修改当前保存的 Key</div>
                    <input type="password" class="form-input" id="api-key" placeholder="sk-...">
                </div>
                
                <div class="btn-group">
                    <button class="btn btn-primary" id="btn-save-api">保存 API 配置</button>
                    <button class="btn btn-secondary" id="btn-test-api">测试连接</button>
                    <button class="btn btn-secondary" id="btn-show-logs" style="display:none;">查看日志</button>
                    <span id="test-result" style="margin-left: 12px; line-height: 36px;"></span>
                </div>
            </div>
        </div>
        
        <!-- 模板面板 -->
        <div class="panel" id="panel-template">
            <div class="section">
                <div class="section-title">当前优化模板</div>
                <div class="section-desc">选择用于优化提示词的系统提示词模板</div>
                
                <div class="form-group">
                    <select class="form-select" id="template-select"></select>
                </div>
            </div>
        </div>
        
        <!-- 管理系统提示词面板 -->
        <div class="panel" id="panel-templateManager">
            <div class="template-layout">
                <div class="template-sidebar">
                    <button class="btn btn-primary" id="btn-add-template" style="width:100%;margin-bottom:12px;">+ 新建模板</button>
                    <div class="template-list" id="template-list"></div>
                </div>
                <div class="template-main">
                    <div class="section" id="template-editor">
                        <div class="form-group">
                            <label class="form-label">模板名称</label>
                            <input type="text" class="form-input" id="tpl-name" placeholder="输入模板名称">
                        </div>
                        <div class="form-group">
                            <label class="form-label">模板描述</label>
                            <input type="text" class="form-input" id="tpl-desc" placeholder="输入模板描述（可选）">
                        </div>
                        <div class="form-group">
                            <label class="form-label">系统提示词</label>
                            <textarea class="form-textarea" id="tpl-prompt" placeholder="在这里编辑系统提示词..."></textarea>
                        </div>
                        <div class="btn-group">
                            <button class="btn btn-primary" id="btn-save-tpl">保存</button>
                            <button class="btn btn-secondary" id="btn-set-current">设为当前</button>
                            <button class="btn btn-secondary" id="btn-reset-tpl" style="display:none;">重置为默认</button>
                            <button class="btn btn-danger" id="btn-delete-tpl" style="display:none;">删除</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- 高级面板 -->
        <div class="panel" id="panel-advanced">
            <div class="section">
                <div class="section-title">快捷键</div>
                <div class="section-desc">快捷键通过 VSCode 键盘快捷方式配置。以下是默认快捷键：</div>
                <div class="hotkey-grid">
                    <div class="hotkey-item">
                        <div class="hotkey-label">开始/停止优化</div>
                        <div class="hotkey-value">Ctrl+Alt+P</div>
                    </div>
                    <div class="hotkey-item">
                        <div class="hotkey-label">撤销优化</div>
                        <div class="hotkey-value">Ctrl+Alt+Q</div>
                    </div>
                    <div class="hotkey-item">
                        <div class="hotkey-label">选择模板</div>
                        <div class="hotkey-value">命令面板</div>
                    </div>
                </div>
                <div class="btn-group">
                    <button class="btn btn-secondary" id="btn-open-keybindings">打开键盘快捷方式设置</button>
                </div>
            </div>
            
            <div class="section">
                <div class="section-title">更多设置</div>
                <div class="btn-group">
                    <button class="btn btn-secondary" id="btn-open-settings">打开 VSCode 设置</button>
                </div>
            </div>
            
            <div class="section">
                <div class="section-title">清除配置</div>
                <div class="section-desc">清除所有本地配置，包括 API 设置、自定义模板等。</div>
                <div class="btn-group">
                    <button class="btn btn-danger" id="btn-clear-config">清除配置</button>
                </div>
            </div>
            
            <div class="section">
                <div class="section-title">工作区索引</div>
                <div class="section-desc">配置是否在优化时读取工作区文件结构，这能帮助 AI 更好地理解项目上下文。</div>
                
                <div class="form-group">
                    <label class="form-label">
                        <input type="checkbox" id="enable-workspace-index" style="margin-right: 8px;">
                        启用工作区索引
                    </label>
                    <div class="form-hint">启用后，优化时会读取工作区文件结构作为上下文</div>
                </div>
                
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">最大文件数</label>
                        <input type="number" class="form-input" id="workspace-index-max-files" placeholder="2000">
                        <div class="form-hint">索引的最大文件数量</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label">最大字符数</label>
                        <input type="number" class="form-input" id="workspace-index-max-chars" placeholder="60000">
                        <div class="form-hint">索引的最大字符数</div>
                    </div>
                </div>
                
                <div class="btn-group">
                    <button class="btn btn-primary" id="btn-save-workspace-index">保存索引设置</button>
                </div>
                
                <div class="section-divider"></div>
                
                <div class="section-title">当前索引预览</div>
                <div class="section-desc">点击刷新查看当前工作区文件结构</div>
                
                <div class="btn-group">
                    <button class="btn btn-secondary" id="btn-refresh-workspace-index">刷新索引</button>
                </div>
                
                <div class="workspace-index-preview" id="workspace-index-preview">
                    <pre id="workspace-index-content" class="code-block">点击"刷新索引"按钮查看工作区结构</pre>
                </div>
            </div>
        </div>
    </div>
    
    <script>
        const vscode = acquireVsCodeApi();
        
        let templates = [];
        let selectedId = '';
        let currentEditTemplate = null;
        
        // DOM 元素
        const tabs = document.querySelectorAll('.tab');
        const panels = document.querySelectorAll('.panel');
        const apiBaseUrl = document.getElementById('api-baseUrl');
        const apiModel = document.getElementById('api-model');
        const apiKey = document.getElementById('api-key');
        const apiStatusBadge = document.getElementById('api-status-badge');
        const currentTemplateName = document.getElementById('current-template-name');
        const templateSelect = document.getElementById('template-select');
        const templateList = document.getElementById('template-list');
        const tplName = document.getElementById('tpl-name');
        const tplDesc = document.getElementById('tpl-desc');
        const tplPrompt = document.getElementById('tpl-prompt');
        const enableWorkspaceIndex = document.getElementById('enable-workspace-index');
        const workspaceIndexMaxFiles = document.getElementById('workspace-index-max-files');
        const workspaceIndexMaxChars = document.getElementById('workspace-index-max-chars');
        const workspaceIndexContent = document.getElementById('workspace-index-content');
        
        // 标签切换
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => t.classList.remove('active'));
                panels.forEach(p => p.classList.remove('active'));
                tab.classList.add('active');
                document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
            });
        });
        
        // API 保存
        document.getElementById('btn-save-api').addEventListener('click', () => {
            vscode.postMessage({
                command: 'saveApiConfig',
                baseUrl: apiBaseUrl.value,
                model: apiModel.value,
                apiKey: apiKey.value
            });
            apiKey.value = '';
        });
        
        // API 测试
        document.getElementById('btn-test-api').addEventListener('click', () => {
            document.getElementById('test-result').innerHTML = '<span style="color:#ff9800">测试中...</span>';
            document.getElementById('btn-show-logs').style.display = 'none';
            vscode.postMessage({
                command: 'testApi',
                baseUrl: apiBaseUrl.value,
                model: apiModel.value,
                apiKey: apiKey.value
            });
        });

        // 查看日志
        document.getElementById('btn-show-logs').addEventListener('click', () => {
            vscode.postMessage({ command: 'showLogs' });
        });
        
        // 模板下拉选择
        templateSelect.addEventListener('change', () => {
            const id = templateSelect.value;
            const tpl = templates.find(t => t.id === id);
            if (tpl) {
                vscode.postMessage({
                    command: 'selectTemplate',
                    id: tpl.id,
                    name: tpl.name
                });
            }
        });
        
        // 新建模板
        document.getElementById('btn-add-template').addEventListener('click', () => {
            vscode.postMessage({
                command: 'addNew',
                template: {
                    name: '新模板',
                    description: '',
                    systemPrompt: ''
                }
            });
        });
        
        // 保存模板
        document.getElementById('btn-save-tpl').addEventListener('click', () => {
            if (!currentEditTemplate) return;
            vscode.postMessage({
                command: 'saveTemplate',
                template: {
                    ...currentEditTemplate,
                    name: tplName.value,
                    description: tplDesc.value,
                    systemPrompt: tplPrompt.value
                }
            });
        });
        
        // 设为当前模板
        document.getElementById('btn-set-current').addEventListener('click', () => {
            if (!currentEditTemplate) return;
            vscode.postMessage({
                command: 'selectTemplate',
                id: currentEditTemplate.id,
                name: currentEditTemplate.name
            });
        });
        
        // 重置为默认
        document.getElementById('btn-reset-tpl').addEventListener('click', () => {
            if (!currentEditTemplate) return;
            vscode.postMessage({
                command: 'resetBuiltin',
                id: currentEditTemplate.id
            });
        });
        
        // 删除模板
        document.getElementById('btn-delete-tpl').addEventListener('click', () => {
            if (!currentEditTemplate) return;
            vscode.postMessage({
                command: 'deleteTemplate',
                id: currentEditTemplate.id
            });
        });
        
        // 打开键盘快捷方式设置
        document.getElementById('btn-open-keybindings').addEventListener('click', () => {
            vscode.postMessage({ command: 'openKeybindings' });
        });
        
        // 打开 VSCode 设置
        document.getElementById('btn-open-settings').addEventListener('click', () => {
            vscode.postMessage({ command: 'openSettings' });
        });
        
        // 清除配置
        document.getElementById('btn-clear-config').addEventListener('click', () => {
            if (confirm('确定要清除所有配置吗？这将重置 API 设置、自定义模板等。')) {
                vscode.postMessage({ command: 'clearConfig' });
            }
        });
        
        // 保存工作区索引设置
        document.getElementById('btn-save-workspace-index').addEventListener('click', () => {
            vscode.postMessage({
                command: 'saveWorkspaceIndexConfig',
                enableWorkspaceIndex: enableWorkspaceIndex.checked,
                workspaceIndexMaxFiles: parseInt(workspaceIndexMaxFiles.value) || 2000,
                workspaceIndexMaxChars: parseInt(workspaceIndexMaxChars.value) || 60000
            });
        });
        
        // 刷新工作区索引
        document.getElementById('btn-refresh-workspace-index').addEventListener('click', () => {
            workspaceIndexContent.textContent = '正在生成索引...';
            vscode.postMessage({ command: 'refreshWorkspaceIndex' });
        });
        
        // 消息处理
        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.command) {
                case 'initialData':
                    loadInitialData(message.data);
                    break;
                case 'updateTemplates':
                    updateTemplates(message.templates, message.selectedId);
                    break;
                case 'saveResult':
                    if (message.success) {
                        vscode.postMessage({ command: 'getInitialData' });
                    }
                    break;
                case 'testApiResult':
                    handleTestApiResult(message);
                    break;
                case 'workspaceIndexRefreshed':
                    if (message.success && message.structure) {
                        workspaceIndexContent.textContent = message.structure;
                    } else {
                        workspaceIndexContent.textContent = message.error || '获取索引失败';
                    }
                    break;
            }
        });
        
        function loadInitialData(data) {
            // API 配置
            apiBaseUrl.value = data.apiBaseUrl || '';
            apiModel.value = data.apiModel || '';
            
            // 更新 API 状态徽章
            if (data.apiKeySet) {
                apiStatusBadge.textContent = '已配置';
                apiStatusBadge.className = 'badge badge-success';
            } else {
                apiStatusBadge.textContent = '未配置';
                apiStatusBadge.className = 'badge badge-warning';
            }
            
            // 模板数据
            templates = data.templates || [];
            selectedId = data.selectedTemplateId || '';
            
            // 工作区索引设置
            if (data.enableWorkspaceIndex !== undefined) {
                enableWorkspaceIndex.checked = data.enableWorkspaceIndex;
            }
            if (data.workspaceIndexMaxFiles !== undefined) {
                workspaceIndexMaxFiles.value = data.workspaceIndexMaxFiles;
            }
            if (data.workspaceIndexMaxChars !== undefined) {
                workspaceIndexMaxChars.value = data.workspaceIndexMaxChars;
            }
            
            // 更新当前模板名称
            const currentTemplate = templates.find(t => t.id === selectedId);
            currentTemplateName.textContent = currentTemplate ? currentTemplate.name : '-';
            
            // 更新模板列表
            updateTemplates(templates, selectedId);
        }
        
        function updateTemplates(templatesData, selectedId) {
            templates = templatesData || [];
            selectedId = selectedId || '';

            // 如果当前编辑的模板已不存在（例如已删除），清空编辑器状态
            if (currentEditTemplate && !templates.find(t => t.id === currentEditTemplate.id)) {
                currentEditTemplate = null;
                tplName.value = '';
                tplDesc.value = '';
                tplPrompt.value = '';
                document.getElementById('btn-reset-tpl').style.display = 'none';
                document.getElementById('btn-delete-tpl').style.display = 'none';
            }

            function escapeHtml(str) {
                return String(str).replace(/[&<>"']/g, (s) => {
                    switch (s) {
                        case '&':
                            return '&amp;';
                        case '<':
                            return '&lt;';
                        case '>':
                            return '&gt;';
                        case '"':
                            return '&quot;';
                        case "'":
                            return '&#39;';
                        default:
                            return s;
                    }
                });
            }
            
            // 更新下拉选择框
            templateSelect.innerHTML = templates.map(t => {
                const name = escapeHtml(t.name || '');
                return (
                    '<option value="' + t.id + '" ' + (t.id === selectedId ? 'selected' : '') + '>' +
                        name +
                    '</option>'
                );
            }).join('');
            
            // 更新模板列表
            templateList.innerHTML = templates.map(t => {
                const isCurrent = t.id === selectedId;
                const isBuiltin = t.isBuiltin;
                const isActive = !!(currentEditTemplate && currentEditTemplate.id === t.id);
                const badges =
                    (isCurrent ? '<span class="template-item-badge current">当前</span>' : '') +
                    (isBuiltin ? '<span class="template-item-badge">内置</span>' : '');
                const name = escapeHtml(t.name || '');
                const desc = escapeHtml(t.description || '无描述');
                return (
                    '<div class="template-item ' + (isActive ? 'active' : '') + '" data-id="' + t.id + '">' +
                        '<div class="template-item-title">' + badges + name + '</div>' +
                        '<div class="template-item-meta">' + desc + '</div>' +
                    '</div>'
                );
            }).join('');
            
            // 绑定点击事件
            templateList.querySelectorAll('.template-item').forEach(item => {
                item.addEventListener('click', () => {
                    const id = item.dataset.id;
                    const tpl = templates.find(t => t.id === id);
                    if (tpl) {
                        selectTemplate(tpl);
                    }
                });
            });
            
            // 更新当前模板名称
            const currentTemplate = templates.find(t => t.id === selectedId);
            currentTemplateName.textContent = currentTemplate ? currentTemplate.name : '-';
        }
        
        function selectTemplate(template) {
            currentEditTemplate = template;
            
            // 更新选中状态
            templateList.querySelectorAll('.template-item').forEach(item => {
                item.classList.toggle('active', item.dataset.id === template.id);
            });
            
            // 填充表单
            tplName.value = template.name;
            tplDesc.value = template.description || '';
            tplPrompt.value = template.systemPrompt || '';
            
            // 显示/隐藏按钮
            document.getElementById('btn-reset-tpl').style.display = template.isBuiltin ? 'inline-block' : 'none';
            document.getElementById('btn-delete-tpl').style.display = template.isBuiltin ? 'none' : 'inline-block';
        }
        
        function handleTestApiResult(result) {
            const testResult = document.getElementById('test-result');
            if (result.success) {
                testResult.innerHTML = \`<span style="color:var(--success)">\${result.message}</span>\`;
            } else {
                testResult.innerHTML = \`<span style="color:var(--danger)">\${result.message}</span>\`;
            }
        }
    </script>
</body>
</html>`;
    }
}
