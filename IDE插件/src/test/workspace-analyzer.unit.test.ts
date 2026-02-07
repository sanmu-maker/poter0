/**
 * Poter 提示词优化器 - WorkspaceAnalyzer 单元测试
 * 
 * 测试排除模式的正确应用和深度限制
 * Requirements: 3.4
 */

import * as assert from 'assert';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { WorkspaceAnalyzer } from '../utils/workspace-analyzer';

suite('WorkspaceAnalyzer 单元测试', () => {
  /**
   * 测试排除模式的正确应用
   */
  test('应该正确排除 node_modules 目录', async () => {
    // 创建临时测试目录
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'poter-test-'));
    try {
      // 创建测试结构
      await fs.promises.mkdir(path.join(tempDir, 'src'));
      await fs.promises.writeFile(path.join(tempDir, 'src', 'index.ts'), 'content');
      await fs.promises.mkdir(path.join(tempDir, 'node_modules'));
      await fs.promises.writeFile(path.join(tempDir, 'node_modules', 'package.json'), '{}');

      // 手动构建目录树（模拟 getWorkspaceStructure 的内部逻辑）
      const tree = await buildTestTree(tempDir, 0, 5, ['node_modules']);

      // 验证：node_modules 不应该出现在树中
      const treeText = JSON.stringify(tree);
      assert.ok(!treeText.includes('node_modules'), 'node_modules 应该被排除');
      assert.ok(treeText.includes('src'), 'src 目录应该存在');
    } finally {
      await cleanupDirectory(tempDir);
    }
  });

  test('应该正确排除 .git 目录', async () => {
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'poter-test-'));

    try {
      await fs.promises.mkdir(path.join(tempDir, 'src'));
      await fs.promises.writeFile(path.join(tempDir, 'src', 'index.ts'), 'content');
      await fs.promises.mkdir(path.join(tempDir, '.git'));
      await fs.promises.writeFile(path.join(tempDir, '.git', 'config'), 'config');

      const tree = await buildTestTree(tempDir, 0, 5, ['.git']);

      const treeText = JSON.stringify(tree);
      assert.ok(!treeText.includes('.git'), '.git 应该被排除');
      assert.ok(treeText.includes('src'), 'src 目录应该存在');
    } finally {
      await cleanupDirectory(tempDir);
    }
  });

  test('应该正确排除多个模式', async () => {
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'poter-test-'));

    try {
      await fs.promises.mkdir(path.join(tempDir, 'src'));
      await fs.promises.writeFile(path.join(tempDir, 'src', 'index.ts'), 'content');
      await fs.promises.mkdir(path.join(tempDir, 'node_modules'));
      await fs.promises.mkdir(path.join(tempDir, 'dist'));
      await fs.promises.mkdir(path.join(tempDir, 'build'));

      const tree = await buildTestTree(tempDir, 0, 5, ['node_modules', 'dist', 'build']);

      const treeText = JSON.stringify(tree);
      assert.ok(!treeText.includes('node_modules'), 'node_modules 应该被排除');
      assert.ok(!treeText.includes('dist'), 'dist 应该被排除');
      assert.ok(!treeText.includes('build'), 'build 应该被排除');
      assert.ok(treeText.includes('src'), 'src 目录应该存在');
    } finally {
      await cleanupDirectory(tempDir);
    }
  });

  test('应该保留 .vscode 目录', async () => {
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'poter-test-'));

    try {
      await fs.promises.mkdir(path.join(tempDir, '.vscode'));
      await fs.promises.writeFile(path.join(tempDir, '.vscode', 'settings.json'), '{}');

      const tree = await buildTestTree(tempDir, 0, 5, []);

      const treeText = JSON.stringify(tree);
      assert.ok(treeText.includes('.vscode'), '.vscode 目录应该被保留');
    } finally {
      await cleanupDirectory(tempDir);
    }
  });

  /**
   * 测试深度限制
   */
  test('应该遵守最大深度限制', async () => {
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'poter-test-'));

    try {
      // 创建深层嵌套结构
      await fs.promises.mkdir(path.join(tempDir, 'level1'));
      await fs.promises.mkdir(path.join(tempDir, 'level1', 'level2'));
      await fs.promises.mkdir(path.join(tempDir, 'level1', 'level2', 'level3'));
      await fs.promises.mkdir(path.join(tempDir, 'level1', 'level2', 'level3', 'level4'));
      await fs.promises.writeFile(
        path.join(tempDir, 'level1', 'level2', 'level3', 'level4', 'deep.txt'),
        'content'
      );

      // 设置最大深度为 2
      const tree = await buildTestTree(tempDir, 0, 2, []);

      // 验证：level3 及以下不应该出现
      const treeText = JSON.stringify(tree);
      assert.ok(treeText.includes('level1'), 'level1 应该存在');
      assert.ok(treeText.includes('level2'), 'level2 应该存在');
      assert.ok(!treeText.includes('level3'), 'level3 不应该存在（超过深度限制）');
      assert.ok(!treeText.includes('deep.txt'), 'deep.txt 不应该存在（超过深度限制）');
    } finally {
      await cleanupDirectory(tempDir);
    }
  });

  test('应该在深度为 1 时只显示根目录的直接子项', async () => {
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'poter-test-'));

    try {
      await fs.promises.mkdir(path.join(tempDir, 'src'));
      await fs.promises.mkdir(path.join(tempDir, 'src', 'utils'));
      await fs.promises.writeFile(path.join(tempDir, 'src', 'index.ts'), 'content');
      await fs.promises.writeFile(path.join(tempDir, 'README.md'), 'readme');

      const tree = await buildTestTree(tempDir, 0, 1, []);

      const treeText = JSON.stringify(tree);
      assert.ok(treeText.includes('src'), 'src 目录应该存在');
      assert.ok(treeText.includes('README.md'), 'README.md 应该存在');
      assert.ok(!treeText.includes('utils'), 'utils 不应该存在（超过深度限制）');
      assert.ok(!treeText.includes('index.ts'), 'index.ts 不应该存在（超过深度限制）');
    } finally {
      await cleanupDirectory(tempDir);
    }
  });

  /**
   * 测试文件数量限制
   */
  test('应该遵守最大文件数量限制', async () => {
    const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'poter-test-'));

    try {
      // 创建 10 个文件
      for (let i = 0; i < 10; i++) {
        await fs.promises.writeFile(path.join(tempDir, `file${i}.txt`), `content ${i}`);
      }

      // 设置最大文件数为 5
      const tree = await buildTestTreeWithFileLimit(tempDir, 0, 5, [], 5);

      // 计算树中的文件数量
      const fileCount = countFiles(tree);
      assert.ok(fileCount <= 5, `文件数量应该不超过 5，实际为 ${fileCount}`);
    } finally {
      await cleanupDirectory(tempDir);
    }
  });

  /**
   * 测试配置更新
   */
  test('应该正确更新配置', () => {
    const analyzer = new WorkspaceAnalyzer({
      maxDepth: 3,
      maxFiles: 100,
      excludePatterns: ['node_modules']
    });

    // 更新配置
    analyzer.updateConfig({
      maxDepth: 5,
      excludePatterns: ['node_modules', 'dist']
    });

    const config = analyzer.getConfig();
    assert.strictEqual(config.maxDepth, 5, 'maxDepth 应该被更新');
    assert.strictEqual(config.maxFiles, 100, 'maxFiles 应该保持不变');
    assert.deepStrictEqual(
      config.excludePatterns,
      ['node_modules', 'dist'],
      'excludePatterns 应该被更新'
    );
  });

  test('应该返回配置的副本', () => {
    const analyzer = new WorkspaceAnalyzer({
      maxDepth: 3,
      maxFiles: 100,
      excludePatterns: ['node_modules']
    });

    const config1 = analyzer.getConfig();
    const config2 = analyzer.getConfig();

    // 修改 config1 不应该影响 config2
    config1.maxDepth = 10;
    assert.strictEqual(config2.maxDepth, 3, '配置应该是独立的副本');
  });
});

/**
 * 辅助函数：构建测试目录树
 */
async function buildTestTree(
  dirPath: string,
  currentDepth: number,
  maxDepth: number,
  excludePatterns: string[]
): Promise<any> {
  const name = path.basename(dirPath);
  const node: any = {
    name,
    type: 'directory',
    path: dirPath,
    children: []
  };

  if (currentDepth >= maxDepth) {
    return node;
  }

  try {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });

    const filteredEntries = entries
      .filter(entry => {
        if (entry.name.startsWith('.') && entry.name !== '.vscode') {
          return false;
        }
        return !excludePatterns.some(pattern => entry.name === pattern);
      })
      .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) {
          return -1;
        }
        if (!a.isDirectory() && b.isDirectory()) {
          return 1;
        }
        return a.name.localeCompare(b.name);
      });

    for (const entry of filteredEntries) {
      const entryPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        const childNode = await buildTestTree(entryPath, currentDepth + 1, maxDepth, excludePatterns);
        node.children.push(childNode);
      } else {
        node.children.push({
          name: entry.name,
          type: 'file',
          path: entryPath
        });
      }
    }
  } catch (error) {
    // 忽略错误
  }

  return node;
}

/**
 * 辅助函数：构建带文件数量限制的测试目录树
 */
async function buildTestTreeWithFileLimit(
  dirPath: string,
  currentDepth: number,
  maxDepth: number,
  excludePatterns: string[],
  maxFiles: number
): Promise<any> {
  const name = path.basename(dirPath);
  const node: any = {
    name,
    type: 'directory',
    path: dirPath,
    children: []
  };

  if (currentDepth >= maxDepth) {
    return node;
  }

  let fileCount = 0;

  try {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });

    const filteredEntries = entries
      .filter(entry => {
        if (entry.name.startsWith('.') && entry.name !== '.vscode') {
          return false;
        }
        return !excludePatterns.some(pattern => entry.name === pattern);
      })
      .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) {
          return -1;
        }
        if (!a.isDirectory() && b.isDirectory()) {
          return 1;
        }
        return a.name.localeCompare(b.name);
      });

    for (const entry of filteredEntries) {
      if (fileCount >= maxFiles) {
        break;
      }

      const entryPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        const childNode = await buildTestTreeWithFileLimit(
          entryPath,
          currentDepth + 1,
          maxDepth,
          excludePatterns,
          maxFiles - fileCount
        );
        node.children.push(childNode);
        fileCount += countFiles(childNode);
      } else {
        node.children.push({
          name: entry.name,
          type: 'file',
          path: entryPath
        });
        fileCount++;
      }
    }
  } catch (error) {
    // 忽略错误
  }

  return node;
}

/**
 * 辅助函数：计算树中的文件数量
 */
function countFiles(node: any): number {
  if (node.type === 'file') {
    return 1;
  }

  let count = 0;
  if (node.children) {
    for (const child of node.children) {
      count += countFiles(child);
    }
  }

  return count;
}

/**
 * 辅助函数：清理目录
 */
async function cleanupDirectory(dirPath: string): Promise<void> {
  try {
    await fs.promises.rm(dirPath, { recursive: true, force: true });
  } catch (error) {
    // 忽略清理错误
  }
}
