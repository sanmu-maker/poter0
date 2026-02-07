/**
 * Poter 提示词优化器 - 工作区分析器
 * 
 * 负责分析当前工作区的目录结构，生成树形文本表示
 */

import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

/**
 * 目录节点接口
 */
export interface DirectoryNode {
  name: string;
  type: 'file' | 'directory';
  path: string;
  children?: DirectoryNode[];
}

/**
 * 工作区结构接口
 */
export interface WorkspaceStructure {
  root: string;
  tree: DirectoryNode;
}

/**
 * 工作区分析器配置
 */
export interface WorkspaceAnalyzerConfig {
  maxDepth: number;
  maxFiles: number;
  excludePatterns: string[];
}

/**
 * 工作区分析器类
 */
export class WorkspaceAnalyzer {
  private config: WorkspaceAnalyzerConfig;
  private fileCount: number = 0;

  constructor(config?: Partial<WorkspaceAnalyzerConfig>) {
    // 使用默认配置或用户提供的配置
    this.config = {
      maxDepth: config?.maxDepth ?? 3,
      maxFiles: config?.maxFiles ?? 100,
      excludePatterns: config?.excludePatterns ?? ['node_modules', '.git', 'dist', 'build', 'out']
    };
  }

  /**
   * 获取工作区目录结构的文本表示
   * @returns 目录结构的树形文本
   */
  public async getWorkspaceStructure(): Promise<string> {
    const workspaceFolders = vscode.workspace.workspaceFolders;

    // 如果没有打开工作区，返回空字符串
    if (!workspaceFolders || workspaceFolders.length === 0) {
      return '';
    }

    // 重置文件计数
    this.fileCount = 0;

    // 获取第一个工作区文件夹
    const rootFolder = workspaceFolders[0];
    const rootPath = rootFolder.uri.fsPath;

    // 构建目录树
    const tree = await this.buildDirectoryTree(rootPath, 0);

    // 生成树形文本
    return this.generateTreeText(tree);
  }

  /**
   * 构建目录树
   * @param dirPath 目录路径
   * @param currentDepth 当前深度
   * @returns 目录节点
   */
  private async buildDirectoryTree(dirPath: string, currentDepth: number): Promise<DirectoryNode> {
    const name = path.basename(dirPath);
    const node: DirectoryNode = {
      name,
      type: 'directory',
      path: dirPath,
      children: []
    };

    // 如果达到最大深度或文件数量限制，停止遍历
    if (currentDepth >= this.config.maxDepth || this.fileCount >= this.config.maxFiles) {
      return node;
    }

    try {
      // 读取目录内容
      const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });

      // 过滤并排序条目
      const filteredEntries = entries
        .filter(entry => !this.shouldExclude(entry.name))
        .sort((a, b) => {
          // 目录优先，然后按名称排序
          if (a.isDirectory() && !b.isDirectory()) {
            return -1;
          }
          if (!a.isDirectory() && b.isDirectory()) {
            return 1;
          }
          return a.name.localeCompare(b.name);
        });

      // 遍历条目
      for (const entry of filteredEntries) {
        // 检查文件数量限制
        if (this.fileCount >= this.config.maxFiles) {
          break;
        }

        const entryPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          // 递归处理子目录
          const childNode = await this.buildDirectoryTree(entryPath, currentDepth + 1);
          node.children!.push(childNode);
        } else {
          // 添加文件节点
          node.children!.push({
            name: entry.name,
            type: 'file',
            path: entryPath
          });
          this.fileCount++;
        }
      }
    } catch (error) {
      // 如果读取目录失败（权限问题等），忽略该目录
      console.error(`无法读取目录 ${dirPath}:`, error);
    }

    return node;
  }

  /**
   * 判断是否应该排除某个文件或目录
   * @param name 文件或目录名称
   * @returns 是否应该排除
   */
  private shouldExclude(name: string): boolean {
    // 排除隐藏文件（以 . 开头，但不排除 .vscode 等配置目录）
    if (name.startsWith('.') && name !== '.vscode') {
      return true;
    }

    // 检查是否匹配排除模式
    return this.config.excludePatterns.some(pattern => {
      // 支持简单的通配符匹配
      if (pattern.includes('*')) {
        const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
        return regex.test(name);
      }
      return name === pattern;
    });
  }

  /**
   * 生成树形文本表示
   * @param tree 目录树
   * @returns 树形文本
   */
  private generateTreeText(tree: DirectoryNode): string {
    const lines: string[] = [];
    
    // 添加根目录
    lines.push(`${tree.name}/`);

    // 递归生成子节点文本
    if (tree.children && tree.children.length > 0) {
      this.generateNodeText(tree.children, '', true, lines);
    }

    return lines.join('\n');
  }

  /**
   * 递归生成节点文本
   * @param nodes 节点数组
   * @param prefix 前缀
   * @param lines 输出行数组
   */
  private generateNodeText(
    nodes: DirectoryNode[],
    prefix: string,
    _isLast: boolean,
    lines: string[]
  ): void {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const isLastNode = i === nodes.length - 1;

      // 生成当前节点的前缀
      const connector = isLastNode ? '└── ' : '├── ';
      const nodeName = node.type === 'directory' ? `${node.name}/` : node.name;
      
      lines.push(`${prefix}${connector}${nodeName}`);

      // 如果是目录且有子节点，递归处理
      if (node.type === 'directory' && node.children && node.children.length > 0) {
        const childPrefix = prefix + (isLastNode ? '    ' : '│   ');
        this.generateNodeText(node.children, childPrefix, isLastNode, lines);
      }
    }
  }

  /**
   * 更新配置
   * @param config 新的配置
   */
  public updateConfig(config: Partial<WorkspaceAnalyzerConfig>): void {
    this.config = {
      ...this.config,
      ...config
    };
  }

  /**
   * 获取当前配置
   * @returns 当前配置
   */
  public getConfig(): WorkspaceAnalyzerConfig {
    return { ...this.config };
  }
}
