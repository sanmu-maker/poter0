/**
 * Poter 提示词优化器 - 平台检测器
 * 
 * 负责检测当前操作系统平台，并提供跨平台的快捷键修饰符适配。
 * 确保快捷键在 Windows、Linux 和 macOS 上正确工作。
 */

/**
 * 支持的操作系统平台
 */
export enum Platform {
  WINDOWS = 'win32',
  MACOS = 'darwin',
  LINUX = 'linux',
  UNKNOWN = 'unknown'
}

/**
 * 快捷键修饰符
 */
export enum ModifierKey {
  CTRL = 'Ctrl',
  CMD = 'Cmd',
  ALT = 'Alt',
  SHIFT = 'Shift'
}

/**
 * 平台检测器接口
 */
export interface IPlatformDetector {
  /**
   * 获取当前操作系统平台
   */
  getPlatform(): Platform;
  
  /**
   * 获取当前平台的主修饰键（Ctrl 或 Cmd）
   */
  getModifierKey(): ModifierKey;
  
  /**
   * 检查是否为 macOS
   */
  isMacOS(): boolean;
  
  /**
   * 检查是否为 Windows
   */
  isWindows(): boolean;
  
  /**
   * 检查是否为 Linux
   */
  isLinux(): boolean;
  
  /**
   * 格式化快捷键字符串（用于显示）
   * @param key 按键（如 'P', 'V', 'A'）
   * @returns 格式化的快捷键字符串（如 'Ctrl+Alt+P' 或 'Cmd+Alt+P'）
   */
  formatShortcut(key: string): string;
}

/**
 * 平台检测器实现
 * 
 * 使用 Node.js 的 process.platform 检测操作系统。
 * 根据平台自动选择正确的修饰键。
 * 
 * Requirements: 9.1, 9.2, 9.3, 9.4
 */
export class PlatformDetector implements IPlatformDetector {
  private platform: Platform;

  constructor() {
    // 检测当前平台
    this.platform = this.detectPlatform();
  }

  /**
   * 检测当前操作系统平台
   * 
   * 使用 Node.js 的 process.platform 属性：
   * - 'win32': Windows
   * - 'darwin': macOS
   * - 'linux': Linux
   * 
   * @returns 当前平台枚举值
   */
  private detectPlatform(): Platform {
    const platformString = process.platform;
    
    switch (platformString) {
      case 'win32':
        return Platform.WINDOWS;
      case 'darwin':
        return Platform.MACOS;
      case 'linux':
        return Platform.LINUX;
      default:
        return Platform.UNKNOWN;
    }
  }

  /**
   * 获取当前操作系统平台
   * 
   * @returns 当前平台枚举值
   */
  getPlatform(): Platform {
    return this.platform;
  }

  /**
   * 获取当前平台的主修饰键
   * 
   * - Windows/Linux: Ctrl
   * - macOS: Cmd
   * 
   * @returns 修饰键枚举值
   * 
   * Requirements: 9.1, 9.2
   */
  getModifierKey(): ModifierKey {
    return this.isMacOS() ? ModifierKey.CMD : ModifierKey.CTRL;
  }

  /**
   * 检查是否为 macOS
   * 
   * @returns true 表示当前平台是 macOS
   * 
   * Requirements: 9.2
   */
  isMacOS(): boolean {
    return this.platform === Platform.MACOS;
  }

  /**
   * 检查是否为 Windows
   * 
   * @returns true 表示当前平台是 Windows
   * 
   * Requirements: 9.1
   */
  isWindows(): boolean {
    return this.platform === Platform.WINDOWS;
  }

  /**
   * 检查是否为 Linux
   * 
   * @returns true 表示当前平台是 Linux
   * 
   * Requirements: 9.1
   */
  isLinux(): boolean {
    return this.platform === Platform.LINUX;
  }

  /**
   * 格式化快捷键字符串（用于显示）
   * 
   * 根据当前平台自动选择正确的修饰键：
   * - Windows/Linux: Ctrl+Key
   * - macOS: Cmd+Key
   * 
   * @param key 按键（如 'Y', 'V', 'A'）
   * @returns 格式化的快捷键字符串
   * 
   * Requirements: 9.3, 9.4
   * 
   * @example
   * // 在 Windows/Linux 上
   * formatShortcut('Alt+P') // 返回 'Ctrl+Alt+P'
   * 
   * // 在 macOS 上
   * formatShortcut('Y') // 返回 'Cmd+Y'
   */
  formatShortcut(key: string): string {
    const modifier = this.getModifierKey();
    return `${modifier}+${key.toUpperCase()}`;
  }
}

/**
 * 全局单例实例
 * 
 * 提供一个全局可访问的平台检测器实例，
 * 避免重复创建和平台检测。
 */
export const platformDetector = new PlatformDetector();
