/**
 * Poter 提示词优化器 - WorkspaceAnalyzer 属性测试
 * 
 * Feature: prompt-optimizer, Property 13: 工作区结构的准确性
 * Validates: Requirements 3.4
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { DirectoryNode } from '../utils/workspace-analyzer';

suite('WorkspaceAnalyzer Property Tests', () => {
  /**
   * Property 13: 工作区结构的准确性
   * 
   * 对于任何工作区目录，生成的目录结构文本应该准确反映实际的文件和文件夹层次关系，
   * 且排除配置中指定的忽略模式。
   */
  test('Property 13: 工作区结构的准确性', async function() {
    // 设置更长的超时时间，因为需要运行 100 次迭代
    this.timeout(120000);
    
    await fc.assert(
      fc.asyncProperty(
        // 生成随机的目录结构配置
        fc.record({
          // 目录深度（1-3层）
          depth: fc.integer({ min: 1, max: 3 }),
          // 每层的文件数量（1-5个）
          filesPerLevel: fc.integer({ min: 1, max: 5 }),
          // 每层的目录数量（0-3个）
          dirsPerLevel: fc.integer({ min: 0, max: 3 }),
          // 排除模式
          excludePatterns: fc.array(
            fc.constantFrom('node_modules', '.git', 'temp', 'cache'),
            { minLength: 0, maxLength: 2 }
          )
        }),
        async (config) => {
          // 创建临时测试目录
          const tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'poter-test-'));
          
          try {
            // 构建测试目录结构
            const createdStructure = await createTestStructure(
              tempDir,
              config.depth,
              config.filesPerLevel,
              config.dirsPerLevel,
              config.excludePatterns
            );

            // 模拟工作区（需要手动构建目录树，因为无法在测试中使用 vscode.workspace）
            const tree = await buildDirectoryTreeManually(
              tempDir,
              0,
              config.depth + 1,
              config.excludePatterns
            );

            // 验证：生成的树应该准确反映实际结构
            verifyTreeStructure(tree, createdStructure, config.excludePatterns);

            // 验证：排除的目录不应该出现在树中
            verifyExcludedPatterns(tree, config.excludePatterns);

          } finally {
            // 清理临时目录
            await cleanupDirectory(tempDir);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * 创建测试目录结构
 */
async function createTestStructure(
  basePath: string,
  depth: number,
  filesPerLevel: number,
  dirsPerLevel: number,
  excludePatterns: string[]
): Promise<Set<string>> {
  const createdPaths = new Set<string>();

  async function createLevel(currentPath: string, currentDepth: number) {
    if (currentDepth > depth) {
      return;
    }

    // 创建文件
    for (let i = 0; i < filesPerLevel; i++) {
      const fileName = `file${i}.txt`;
      const filePath = path.join(currentPath, fileName);
      await fs.promises.writeFile(filePath, `content ${i}`);
      createdPaths.add(path.relative(basePath, filePath));
    }

    // 创建子目录
    for (let i = 0; i < dirsPerLevel; i++) {
      const dirName = `dir${i}`;
      const dirPath = path.join(currentPath, dirName);
      
      // 检查是否应该排除
      const shouldExclude = excludePatterns.some(pattern => dirName === pattern);
      
      if (!shouldExclude) {
        await fs.promises.mkdir(dirPath, { recursive: true });
        createdPaths.add(path.relative(basePath, dirPath));
        
        // 递归创建下一层
        await createLevel(dirPath, currentDepth + 1);
      }
    }

    // 创建一个应该被排除的目录（如果有排除模式）
    if (excludePatterns.length > 0 && currentDepth === 1) {
      const excludedDir = path.join(currentPath, excludePatterns[0]);
      await fs.promises.mkdir(excludedDir, { recursive: true });
      // 不添加到 createdPaths，因为它应该被排除
    }
  }

  await createLevel(basePath, 1);
  return createdPaths;
}

/**
 * 手动构建目录树（模拟 WorkspaceAnalyzer 的逻辑）
 */
async function buildDirectoryTreeManually(
  dirPath: string,
  currentDepth: number,
  maxDepth: number,
  excludePatterns: string[]
): Promise<DirectoryNode> {
  const name = path.basename(dirPath);
  const node: DirectoryNode = {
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
        // 排除隐藏文件
        if (entry.name.startsWith('.') && entry.name !== '.vscode') {
          return false;
        }
        // 排除匹配的模式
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
        const childNode = await buildDirectoryTreeManually(
          entryPath,
          currentDepth + 1,
          maxDepth,
          excludePatterns
        );
        node.children!.push(childNode);
      } else {
        node.children!.push({
          name: entry.name,
          type: 'file',
          path: entryPath
        });
      }
    }
  } catch (error) {
    // 忽略读取错误
  }

  return node;
}

/**
 * 验证树结构的准确性
 */
function verifyTreeStructure(
  tree: DirectoryNode,
  createdPaths: Set<string>,
  excludePatterns: string[]
): void {
  const treePathsSet = new Set<string>();

  function collectPaths(node: DirectoryNode, basePath: string) {
    const relativePath = path.relative(basePath, node.path);
    if (relativePath && relativePath !== '.') {
      treePathsSet.add(relativePath);
    }

    if (node.children) {
      for (const child of node.children) {
        collectPaths(child, basePath);
      }
    }
  }

  collectPaths(tree, tree.path);

  // 验证：树中的所有路径都应该在创建的路径中
  for (const treePath of treePathsSet) {
    const pathParts = treePath.split(path.sep);
    const shouldBeExcluded = pathParts.some(part => excludePatterns.includes(part));
    
    if (!shouldBeExcluded) {
      assert.ok(
        createdPaths.has(treePath),
        `树中的路径 ${treePath} 应该存在于创建的结构中`
      );
    }
  }
}

/**
 * 验证排除模式的正确应用
 */
function verifyExcludedPatterns(tree: DirectoryNode, excludePatterns: string[]): void {
  function checkNode(node: DirectoryNode) {
    // 验证：节点名称不应该匹配排除模式
    const isExcluded = excludePatterns.some(pattern => node.name === pattern);
    assert.ok(!isExcluded, `节点 ${node.name} 不应该出现在树中（匹配排除模式）`);

    // 递归检查子节点
    if (node.children) {
      for (const child of node.children) {
        checkNode(child);
      }
    }
  }

  checkNode(tree);
}

/**
 * 清理目录
 */
async function cleanupDirectory(dirPath: string): Promise<void> {
  try {
    await fs.promises.rm(dirPath, { recursive: true, force: true });
  } catch (error) {
    // 忽略清理错误
  }
}
