/**
 * Poter 提示词优化器 - VSCode 扩展入口
 * 
 * 本文件负责扩展的激活和停用，初始化所有核心模块，
 * 注册命令和状态栏按钮，设置配置监听。
 */

import * as vscode from 'vscode';
import { CommandHandler } from './commands/command-handler';
import { StatusBar } from './ui/status-bar';
import { TemplateManagerPanel } from './ui/template-manager-webview';
import { ConfigManager } from './utils/config-manager';
import { COMMANDS } from './utils/constants';
import { logger } from './utils/logger';
import { migrateOldConfig } from './config/migration';
import * as TemplateStore from './templates/template-store';

// 全局变量，用于在 deactivate 时清理资源
let commandHandler: CommandHandler | undefined;
let statusBar: StatusBar | undefined;
let configManager: ConfigManager | undefined;
let outputChannel: vscode.OutputChannel | undefined;

/**
 * 扩展激活函数
 * 
 * 当扩展首次被激活时调用（通常是在执行命令或满足激活事件时）
 * 
 * 职责：
 * 1. 初始化所有核心模块
 * 2. 注册所有命令
 * 3. 创建状态栏按钮
 * 4. 设置配置监听
 * 
 * Requirements: 7.1, 1.1
 */
export async function activate(context: vscode.ExtensionContext) {
	// 创建输出通道
	outputChannel = vscode.window.createOutputChannel('Poter');
	context.subscriptions.push(outputChannel);

	// 设置logger的输出通道
	logger.setOutputChannel(outputChannel);

	outputChannel.appendLine('='.repeat(50));
	outputChannel.appendLine('Poter 提示词优化器正在激活...');
	outputChannel.appendLine('='.repeat(50));
	console.log('Poter 提示词优化器正在激活...');

	try {
		// 0. 执行配置迁移 (Phase 1)
		outputChannel.appendLine('[0/7] 检查并执行配置迁移...');
		await migrateOldConfig(context);
		outputChannel.appendLine('✓ 配置迁移检查完成');

		// 1. 初始化配置管理器
		outputChannel.appendLine('[1/7] 初始化配置管理器...');
		configManager = ConfigManager.getInstance(context);
		outputChannel.appendLine('✓ 配置管理器初始化成功');

		// 2. 初始化模板存储 (Phase 7.1)
		outputChannel.appendLine('[2/7] 初始化模板存储...');
		TemplateStore.initTemplateStore(context);
		outputChannel.appendLine('✓ 模板存储初始化成功');

		// 3. 初始化命令处理器
		outputChannel.appendLine('[3/7] 初始化命令处理器...');
		commandHandler = new CommandHandler();
		outputChannel.appendLine('✓ 命令处理器初始化成功');

		// 4. 注册所有命令
		outputChannel.appendLine('[4/7] 注册命令...');
		commandHandler.registerCommands(context);
		outputChannel.appendLine('✓ 已注册命令：optimize, cancel, undo');
		console.log('已注册优化命令：optimize, cancel, undo');

		// 5. 创建状态栏按钮
		outputChannel.appendLine('[5/7] 创建状态栏按钮...');
		statusBar = new StatusBar();
		statusBar.show();
		outputChannel.appendLine('✓ 状态栏按钮创建成功');
		console.log('已创建状态栏按钮');

		// 6. 设置状态栏更新回调
		commandHandler.setStatusBarUpdateCallback((state) => {
			statusBar?.updateState(state);
		});
		outputChannel.appendLine('✓ 状态栏回调设置成功');

		// 7. 注册配置面板命令
		outputChannel.appendLine('[6/7] 注册配置面板命令...');

		// 注册新的模板管理面板命令
		const openTemplateManagerCommand = vscode.commands.registerCommand(
			'poter.openTemplateManager',
			() => {
				outputChannel?.appendLine('打开模板/配置面板...');
				TemplateManagerPanel.createOrShow(context.extensionUri, context);
			}
		);
		context.subscriptions.push(openTemplateManagerCommand);

		// 注册选择模板命令 (Phase 7.1.4, 7.1.5)
		const selectTemplateCommand = vscode.commands.registerCommand(
			'poter.selectTemplate',
			async () => {
				const items = TemplateStore.getTemplatesForQuickPick();
				const selected = await vscode.window.showQuickPick(items, {
					placeHolder: '选择要使用的提示词模板',
					title: 'Poter: 切换模板'
				});

				if (selected) {
					const template = TemplateStore.findTemplateByName(selected.label);
					if (template) {
						await TemplateStore.setSelectedTemplateId(template.id);
						vscode.window.showInformationMessage(`已切换到模板: ${template.name}`);
					}
				}
			}
		);
		context.subscriptions.push(selectTemplateCommand);

		// 兼容旧命令（如果不打算移除）或者重定向
		const openConfigCommand = vscode.commands.registerCommand(
			COMMANDS.OPEN_CONFIG,
			() => {
				// Redirect to new panel
				vscode.commands.executeCommand('poter.openTemplateManager');
			}
		);
		context.subscriptions.push(openConfigCommand);
		outputChannel.appendLine('✓ 配置面板命令注册成功');
		console.log('已注册配置面板命令');

		// 7. 设置配置变化监听
		outputChannel.appendLine('[6/6] 设置配置监听...');
		const configChangeDisposable = configManager.onConfigChange((e) => {
			outputChannel?.appendLine(`配置已更改：${e.affectsConfiguration('poter')}`);
			console.log('配置已更改，受影响的配置键：', e.affectsConfiguration('poter'));

			// 配置变化时，可以在这里执行必要的更新操作
			// 例如：重新初始化 AI 客户端等
		});
		context.subscriptions.push(configChangeDisposable);
		outputChannel.appendLine('✓ 配置监听设置成功');

		// 8. 将状态栏按钮添加到订阅列表，确保在扩展停用时清理
		context.subscriptions.push({
			dispose: () => {
				statusBar?.dispose();
			}
		});

		outputChannel.appendLine('='.repeat(50));
		outputChannel.appendLine('✓ Poter 提示词优化器已成功激活！');
		outputChannel.appendLine('='.repeat(50));
		outputChannel.appendLine('');
		outputChannel.appendLine('使用说明：');
		outputChannel.appendLine('1. 点击状态栏的 "Poter" 按钮打开配置面板');
		outputChannel.appendLine('2. 配置 API 地址、密钥和模型');
		outputChannel.appendLine('3. 使用快捷键 Ctrl+Alt+P (Windows/Linux) 或 Cmd+Alt+P (macOS) 优化提示词');
		outputChannel.appendLine('');

		console.log('Poter 提示词优化器已成功激活！');

		// 显示激活成功提示（可选，根据用户配置）
		vscode.window.showInformationMessage('Poter 提示词优化器已激活！查看输出窗口了解详情。');

	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : '未知错误';
		outputChannel.appendLine('');
		outputChannel.appendLine('✗ 激活失败！');
		outputChannel.appendLine(`错误：${errorMsg}`);
		outputChannel.appendLine('');

		console.error('激活 Poter 扩展时发生错误：', error);
		vscode.window.showErrorMessage(
			`Poter 扩展激活失败：${errorMsg}`
		);
	}
}

/**
 * 扩展停用函数
 * 
 * 当扩展被停用时调用（通常是在 VSCode 关闭或扩展被禁用时）
 * 
 * 职责：
 * 1. 清理资源
 * 2. 取消订阅
 * 3. 释放内存
 * 
 * Requirements: 通用清理
 */
export function deactivate() {
	if (outputChannel) {
		outputChannel.appendLine('='.repeat(50));
		outputChannel.appendLine('Poter 提示词优化器正在停用...');
		outputChannel.appendLine('='.repeat(50));
	}
	console.log('Poter 提示词优化器正在停用...');

	try {
		// 清理状态栏按钮
		if (statusBar) {
			statusBar.dispose();
			statusBar = undefined;
			outputChannel?.appendLine('✓ 状态栏按钮已清理');
		}

		// 清理配置面板
		if (TemplateManagerPanel.currentPanel) {
			TemplateManagerPanel.currentPanel.dispose();
			outputChannel?.appendLine('✓ 配置面板已清理');
		}

		// 清理命令处理器
		// 注意：命令处理器的清理主要由 VSCode 的 subscriptions 机制处理
		commandHandler = undefined;
		outputChannel?.appendLine('✓ 命令处理器已清理');

		// 清理配置管理器
		configManager = undefined;
		outputChannel?.appendLine('✓ 配置管理器已清理');

		if (outputChannel) {
			outputChannel.appendLine('='.repeat(50));
			outputChannel.appendLine('✓ Poter 提示词优化器已成功停用');
			outputChannel.appendLine('='.repeat(50));
		}
		console.log('Poter 提示词优化器已成功停用');

		// 清理输出通道
		if (outputChannel) {
			outputChannel.dispose();
			outputChannel = undefined;
		}

	} catch (error) {
		const errorMsg = error instanceof Error ? error.message : '未知错误';
		outputChannel?.appendLine(`✗ 停用时发生错误：${errorMsg}`);
		console.error('停用 Poter 扩展时发生错误：', error);
	}
}
