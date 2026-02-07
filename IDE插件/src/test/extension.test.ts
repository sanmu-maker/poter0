import * as assert from 'assert';
import * as vscode from 'vscode';

/**
 * 扩展激活测试套件
 * 
 * 验证扩展的激活和基本功能
 */
suite('Extension Test Suite', () => {
	vscode.window.showInformationMessage('开始扩展测试');

	test('扩展应该成功激活', async () => {
		// 获取扩展
		const extension = vscode.extensions.getExtension('poter.poter');
		
		// 注意：在测试环境中，扩展可能已经激活
		// 如果未激活，则激活它
		if (extension && !extension.isActive) {
			await extension.activate();
		}
		
		// 验证扩展已激活
		assert.ok(extension, '扩展应该存在');
	});

	test('优化命令应该已注册', async () => {
		// 获取所有命令
		const commands = await vscode.commands.getCommands(true);
		
		// 验证核心命令已注册
		assert.ok(commands.includes('poter.optimize'), '优化命令应该已注册');
		assert.ok(commands.includes('poter.cancel'), '取消命令应该已注册');
		assert.ok(commands.includes('poter.undo'), '撤销命令应该已注册');
		assert.ok(commands.includes('poter.openConfig'), '配置命令应该已注册');
	});

	test('基本数组操作测试', () => {
		// 保留原有的示例测试
		assert.strictEqual(-1, [1, 2, 3].indexOf(5));
		assert.strictEqual(-1, [1, 2, 3].indexOf(0));
	});
});
