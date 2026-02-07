/**
 * Poter 提示词优化器 - ConfigPanel 单元测试
 * Feature: prompt-optimizer
 * Validates: Requirements 8.2
 */

import * as assert from 'assert';
import * as vscode from 'vscode';
import { ConfigPanel, WebviewMessage } from '../ui/config-panel';
import { ConfigManager } from '../utils/config-manager';

suite('ConfigPanel 单元测试', () => {
  let configManager: ConfigManager;
  
  setup(() => {
    configManager = ConfigManager.getInstance();
  });
  
  teardown(() => {
    // 清理
  });
  
  /**
   * 测试消息处理 - getConfig 命令
   * Requirements: 8.2
   */
  test('应该正确处理 getConfig 消息', async () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    // 创建模拟的 webview 面板
    const mockWebview = {
      postMessage: (message: any) => {
        // 验证发送的消息格式
        assert.strictEqual(message.command, 'loadConfig');
        assert.ok(message.data);
        assert.ok(message.data.api);
        assert.ok(message.data.prompts);
        assert.ok(message.data.workspace);
      }
    };
    
    // 设置私有属性 panel
    (panel as any).panel = {
      webview: mockWebview
    };
    
    // 处理 getConfig 消息
    const message: WebviewMessage = {
      command: 'getConfig'
    };
    
    await panel.handleMessage(message);
  });
  
  /**
   * 测试消息处理 - saveConfig 命令（成功场景）
   * Requirements: 8.2
   */
  test('应该正确处理 saveConfig 消息（有效配置）', async () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    let messageReceived = false;
    const mockWebview = {
      postMessage: (message: any) => {
        if (message.command === 'saveSuccess') {
          messageReceived = true;
          assert.ok(message.data.message);
        }
      }
    };
    
    (panel as any).panel = {
      webview: mockWebview
    };
    
    // 准备有效的配置数据
    const validConfig = {
      api: {
        url: 'https://api.openai.com/v1/chat/completions',
        key: 'sk-test-key',
        model: 'gpt-4',
        timeout: 30000
      },
      prompts: {
        system: '你是一个提示词优化助手',
        userTuning: '请保持简洁'
      },
      workspace: {
        maxDepth: 3,
        maxFiles: 100,
        excludePatterns: ['node_modules', '.git']
      }
    };
    
    const message: WebviewMessage = {
      command: 'saveConfig',
      data: validConfig
    };
    
    await panel.handleMessage(message);
    
    // 验证消息已发送
    assert.strictEqual(messageReceived, true, '应该发送 saveSuccess 消息');
  });
  
  /**
   * 测试消息处理 - saveConfig 命令（验证失败场景）
   * Requirements: 8.2
   */
  test('应该正确处理 saveConfig 消息（无效配置）', async () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    let validationErrorReceived = false;
    const mockWebview = {
      postMessage: (message: any) => {
        if (message.command === 'validationError') {
          validationErrorReceived = true;
          assert.ok(message.data.errors);
          assert.ok(Array.isArray(message.data.errors));
        }
      }
    };
    
    (panel as any).panel = {
      webview: mockWebview
    };
    
    // 准备无效的配置数据（缺少必需字段）
    const invalidConfig = {
      api: {
        url: '',  // 空 URL
        key: '',  // 空 key
        model: 'gpt-4',
        timeout: 30000
      }
    };
    
    const message: WebviewMessage = {
      command: 'saveConfig',
      data: invalidConfig
    };
    
    await panel.handleMessage(message);
    
    // 验证验证错误消息已发送
    assert.strictEqual(validationErrorReceived, true, '应该发送 validationError 消息');
  });
  
  /**
   * 测试消息处理 - testConnection 命令
   * Requirements: 8.2
   */
  test('应该正确处理 testConnection 消息', async () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    let testResultReceived = false;
    const mockWebview = {
      postMessage: (message: any) => {
        if (message.command === 'testResult' || message.command === 'testError') {
          testResultReceived = true;
        }
      }
    };
    
    (panel as any).panel = {
      webview: mockWebview
    };
    
    const message: WebviewMessage = {
      command: 'testConnection'
    };
    
    // testConnection 是异步的，可能需要时间完成
    // 使用 Promise 来等待消息发送
    const testPromise = panel.handleMessage(message);
    
    // 等待一小段时间让异步操作完成
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 等待 handleMessage 完成
    await testPromise;
    
    // 验证测试结果消息已发送（可能成功或失败）
    assert.strictEqual(testResultReceived, true, '应该发送测试结果消息');
  }).timeout(5000); // 增加超时时间
  
  /**
   * 测试面板显示和隐藏
   * Requirements: 8.1
   */
  test('应该能够显示和隐藏配置面板', () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    // 显示面板
    panel.show();
    
    // 验证面板已创建
    assert.ok((panel as any).panel, '面板应该被创建');
    
    // 隐藏面板
    panel.hide();
    
    // 验证面板已销毁
    assert.strictEqual((panel as any).panel, undefined, '面板应该被销毁');
  });
  
  /**
   * 测试重复显示面板
   * Requirements: 8.1
   */
  test('应该能够重复显示已存在的面板', () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    // 第一次显示
    panel.show();
    const firstPanel = (panel as any).panel;
    
    // 第二次显示（应该重用现有面板）
    panel.show();
    const secondPanel = (panel as any).panel;
    
    // 验证是同一个面板实例
    assert.strictEqual(firstPanel, secondPanel, '应该重用现有面板');
    
    // 清理
    panel.hide();
  });
  
  /**
   * 测试配置验证错误处理
   * Requirements: 8.2
   */
  test('应该正确处理配置验证错误', async () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    let validationErrorReceived = false;
    const mockWebview = {
      postMessage: (message: any) => {
        if (message.command === 'validationError') {
          validationErrorReceived = true;
          assert.ok(message.data.errors);
          assert.ok(Array.isArray(message.data.errors));
          // 验证错误消息包含超时相关的错误
          const hasTimeoutError = message.data.errors.some((err: string) => 
            err.includes('超时') || err.includes('timeout')
          );
          assert.ok(hasTimeoutError, '应该包含超时相关的错误消息');
        }
      }
    };
    
    (panel as any).panel = {
      webview: mockWebview
    };
    
    // 准备会导致验证错误的配置（无效的超时值）
    const problematicConfig = {
      api: {
        url: 'https://api.openai.com/v1/chat/completions',
        key: 'sk-test-key',
        model: 'gpt-4',
        timeout: -1  // 无效的超时值（小于等于 0）
      },
      prompts: {
        system: '你是一个提示词优化助手'
      }
    };
    
    const message: WebviewMessage = {
      command: 'saveConfig',
      data: problematicConfig
    };
    
    await panel.handleMessage(message);
    
    // 验证验证错误消息已发送
    assert.strictEqual(validationErrorReceived, true, '应该发送 validationError 消息');
  });
  
  /**
   * 测试 HTML 内容生成
   * Requirements: 8.1, 8.6
   */
  test('应该生成有效的 HTML 内容', () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    // 通过反射获取私有方法
    const getHtmlContent = (panel as any).getHtmlContent.bind(panel);
    const html = getHtmlContent();
    
    // 验证 HTML 基本结构
    assert.ok(html.includes('<!DOCTYPE html>'), 'HTML 应包含 DOCTYPE');
    assert.ok(html.includes('<html'), 'HTML 应包含 html 标签');
    assert.ok(html.includes('<head>'), 'HTML 应包含 head 标签');
    assert.ok(html.includes('<body>'), 'HTML 应包含 body 标签');
    
    // 验证包含必需的表单字段
    assert.ok(html.includes('id="apiUrl"'), 'HTML 应包含 API URL 字段');
    assert.ok(html.includes('id="apiKey"'), 'HTML 应包含 API Key 字段');
    assert.ok(html.includes('id="apiModel"'), 'HTML 应包含 API Model 字段');
    assert.ok(html.includes('id="systemPrompt"'), 'HTML 应包含系统提示词字段');
    
    // 验证包含必需的按钮
    assert.ok(html.includes('id="saveButton"'), 'HTML 应包含保存按钮');
    assert.ok(html.includes('id="testButton"'), 'HTML 应包含测试连接按钮');
  });
  
  /**
   * 测试面板标题
   * Requirements: 8.1
   */
  test('应该设置正确的面板标题', () => {
    const panel = new ConfigPanel(null as any, configManager);
    
    panel.show();
    
    const webviewPanel = (panel as any).panel as vscode.WebviewPanel;
    assert.strictEqual(webviewPanel.title, 'Poter 配置', '面板标题应该是 "Poter 配置"');
    
    panel.hide();
  });
});
