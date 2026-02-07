/**
 * Poter 提示词优化器 - PlatformDetector 属性测试
 * 
 * Feature: prompt-optimizer, Property 9: 跨平台快捷键修饰符的正确适配
 * Validates: Requirements 9.1, 9.2, 9.3, 9.4
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import { PlatformDetector, Platform, ModifierKey } from '../utils/platform-detector';

suite('PlatformDetector Property Tests', () => {
  let platformDetector: PlatformDetector;

  setup(() => {
    platformDetector = new PlatformDetector();
  });

  /**
   * Property 9: 跨平台快捷键修饰符的正确适配
   * 
   * 对于任何操作系统平台（Windows、Linux、macOS），系统应该使用该平台对应的
   * 正确修饰键：Windows/Linux 使用 Ctrl，macOS 使用 Cmd。
   * 
   * 测试策略：
   * - 检测当前实际运行的平台
   * - 验证 getModifierKey() 返回正确的修饰键
   * - 验证平台检测方法（isMacOS、isWindows、isLinux）的一致性
   * - 验证快捷键格式化的正确性
   * 
   * Validates: Requirements 9.1, 9.2, 9.3, 9.4
   */
  test('Property 9: 跨平台快捷键修饰符的正确适配 - 修饰键与平台匹配', async () => {
    await fc.assert(
      fc.asyncProperty(
        // 生成随机的按键字符（A-Z）
        fc.constantFrom('A', 'B', 'C', 'V', 'X', 'Y', 'Z'),
        async (key) => {
          // 获取当前平台
          const currentPlatform = platformDetector.getPlatform();
          
          // 获取修饰键
          const modifierKey = platformDetector.getModifierKey();
          
          // 验证修饰键与平台的对应关系
          if (currentPlatform === Platform.MACOS) {
            // macOS 应该使用 Cmd
            assert.strictEqual(
              modifierKey,
              ModifierKey.CMD,
              'macOS 平台应该使用 Cmd 修饰键'
            );
            assert.strictEqual(
              platformDetector.isMacOS(),
              true,
              'isMacOS() 应该返回 true'
            );
          } else if (currentPlatform === Platform.WINDOWS || currentPlatform === Platform.LINUX) {
            // Windows 和 Linux 应该使用 Ctrl
            assert.strictEqual(
              modifierKey,
              ModifierKey.CTRL,
              'Windows/Linux 平台应该使用 Ctrl 修饰键'
            );
            
            if (currentPlatform === Platform.WINDOWS) {
              assert.strictEqual(
                platformDetector.isWindows(),
                true,
                'isWindows() 应该返回 true'
              );
            } else {
              assert.strictEqual(
                platformDetector.isLinux(),
                true,
                'isLinux() 应该返回 true'
              );
            }
          }
          
          // 验证快捷键格式化的正确性
          const formattedShortcut = platformDetector.formatShortcut(key);
          const expectedShortcut = `${modifierKey}+${key.toUpperCase()}`;
          
          assert.strictEqual(
            formattedShortcut,
            expectedShortcut,
            `快捷键格式化不正确: 期望 ${expectedShortcut}, 实际 ${formattedShortcut}`
          );
          
          // 验证格式化的快捷键包含正确的修饰键
          assert.ok(
            formattedShortcut.startsWith(modifierKey),
            `格式化的快捷键应该以 ${modifierKey} 开头`
          );
          
          // 验证格式化的快捷键包含按键
          assert.ok(
            formattedShortcut.includes(key.toUpperCase()),
            `格式化的快捷键应该包含按键 ${key.toUpperCase()}`
          );
          
          return true;
        }
      ),
      {
        numRuns: 100, // 运行 100 次迭代
        verbose: true,
        endOnFailure: true,
      }
    );
  });

  /**
   * Property 9 扩展: 测试平台检测的一致性
   * 
   * 验证平台检测方法之间的逻辑一致性：
   * - 只有一个平台检测方法应该返回 true
   * - getPlatform() 的返回值应该与平台检测方法一致
   */
  test('Property 9 扩展: 平台检测的一致性 - 只有一个平台为真', async () => {
    await fc.assert(
      fc.asyncProperty(
        // 生成随机数用于触发多次检测
        fc.integer({ min: 1, max: 10 }),
        async (_iteration) => {
          // 获取所有平台检测结果
          const isMacOS = platformDetector.isMacOS();
          const isWindows = platformDetector.isWindows();
          const isLinux = platformDetector.isLinux();
          
          // 计算有多少个平台检测返回 true
          const trueCount = [isMacOS, isWindows, isLinux].filter(Boolean).length;
          
          // 应该只有一个平台检测返回 true（或者都是 false 如果是未知平台）
          assert.ok(
            trueCount <= 1,
            `应该只有一个平台检测返回 true，但有 ${trueCount} 个`
          );
          
          // 验证 getPlatform() 与平台检测方法的一致性
          const platform = platformDetector.getPlatform();
          
          if (platform === Platform.MACOS) {
            assert.strictEqual(isMacOS, true, 'getPlatform() 返回 MACOS 时，isMacOS() 应该返回 true');
            assert.strictEqual(isWindows, false, 'getPlatform() 返回 MACOS 时，isWindows() 应该返回 false');
            assert.strictEqual(isLinux, false, 'getPlatform() 返回 MACOS 时，isLinux() 应该返回 false');
          } else if (platform === Platform.WINDOWS) {
            assert.strictEqual(isMacOS, false, 'getPlatform() 返回 WINDOWS 时，isMacOS() 应该返回 false');
            assert.strictEqual(isWindows, true, 'getPlatform() 返回 WINDOWS 时，isWindows() 应该返回 true');
            assert.strictEqual(isLinux, false, 'getPlatform() 返回 WINDOWS 时，isLinux() 应该返回 false');
          } else if (platform === Platform.LINUX) {
            assert.strictEqual(isMacOS, false, 'getPlatform() 返回 LINUX 时，isMacOS() 应该返回 false');
            assert.strictEqual(isWindows, false, 'getPlatform() 返回 LINUX 时，isWindows() 应该返回 false');
            assert.strictEqual(isLinux, true, 'getPlatform() 返回 LINUX 时，isLinux() 应该返回 true');
          } else if (platform === Platform.UNKNOWN) {
            assert.strictEqual(isMacOS, false, 'getPlatform() 返回 UNKNOWN 时，isMacOS() 应该返回 false');
            assert.strictEqual(isWindows, false, 'getPlatform() 返回 UNKNOWN 时，isWindows() 应该返回 false');
            assert.strictEqual(isLinux, false, 'getPlatform() 返回 UNKNOWN 时，isLinux() 应该返回 false');
          }
          
          return true;
        }
      ),
      {
        numRuns: 100,
        verbose: true,
        endOnFailure: true,
      }
    );
  });

  /**
   * Property 9 扩展: 测试快捷键格式化的幂等性
   * 
   * 验证对同一个按键多次调用 formatShortcut() 返回相同结果
   */
  test('Property 9 扩展: 快捷键格式化的幂等性 - 多次调用返回一致结果', async () => {
    await fc.assert(
      fc.asyncProperty(
        // 生成随机的按键字符和调用次数
        fc.record({
          key: fc.constantFrom('A', 'B', 'C', 'V', 'X', 'Y', 'Z'),
          callCount: fc.integer({ min: 2, max: 10 })
        }),
        async ({ key, callCount }) => {
          // 第一次调用
          const firstResult = platformDetector.formatShortcut(key);
          
          // 多次调用并收集结果
          const results: string[] = [firstResult];
          for (let i = 1; i < callCount; i++) {
            results.push(platformDetector.formatShortcut(key));
          }
          
          // 验证所有结果都相同（幂等性）
          const allSame = results.every(result => result === firstResult);
          assert.strictEqual(
            allSame,
            true,
            `快捷键格式化结果不一致: ${results.join(', ')}`
          );
          
          return true;
        }
      ),
      {
        numRuns: 100,
        verbose: true,
        endOnFailure: true,
      }
    );
  });

  /**
   * Property 9 扩展: 测试快捷键格式化的大小写处理
   * 
   * 验证无论输入大写还是小写按键，formatShortcut() 都返回大写的按键
   */
  test('Property 9 扩展: 快捷键格式化的大小写处理 - 统一转换为大写', async () => {
    await fc.assert(
      fc.asyncProperty(
        // 生成随机的按键字符（包括大小写）
        fc.constantFrom('a', 'A', 'y', 'Y', 'v', 'V', 'z', 'Z'),
        async (key) => {
          // 格式化快捷键
          const formattedShortcut = platformDetector.formatShortcut(key);
          
          // 提取按键部分（修饰键+按键）
          const parts = formattedShortcut.split('+');
          assert.strictEqual(parts.length, 2, '格式化的快捷键应该包含修饰键和按键两部分');
          
          const keyPart = parts[1];
          
          // 验证按键部分是大写
          assert.strictEqual(
            keyPart,
            key.toUpperCase(),
            `按键应该转换为大写: 期望 ${key.toUpperCase()}, 实际 ${keyPart}`
          );
          
          // 验证按键部分没有小写字母
          assert.strictEqual(
            keyPart,
            keyPart.toUpperCase(),
            '按键部分不应该包含小写字母'
          );
          
          return true;
        }
      ),
      {
        numRuns: 100,
        verbose: true,
        endOnFailure: true,
      }
    );
  });

  /**
   * Property 9 扩展: 测试修饰键的稳定性
   * 
   * 验证在同一次运行中，getModifierKey() 总是返回相同的修饰键
   */
  test('Property 9 扩展: 修饰键的稳定性 - 运行期间保持不变', async () => {
    await fc.assert(
      fc.asyncProperty(
        // 生成调用次数
        fc.integer({ min: 5, max: 20 }),
        async (callCount) => {
          // 第一次调用
          const firstModifier = platformDetector.getModifierKey();
          
          // 多次调用并验证结果
          for (let i = 1; i < callCount; i++) {
            const currentModifier = platformDetector.getModifierKey();
            assert.strictEqual(
              currentModifier,
              firstModifier,
              `修饰键在运行期间应该保持不变: 期望 ${firstModifier}, 实际 ${currentModifier}`
            );
          }
          
          // 验证修饰键是有效值
          assert.ok(
            firstModifier === ModifierKey.CTRL || firstModifier === ModifierKey.CMD,
            `修饰键应该是 Ctrl 或 Cmd，实际是 ${firstModifier}`
          );
          
          return true;
        }
      ),
      {
        numRuns: 100,
        verbose: true,
        endOnFailure: true,
      }
    );
  });

  /**
   * Property 9 扩展: 测试平台检测的稳定性
   * 
   * 验证在同一次运行中，getPlatform() 总是返回相同的平台
   */
  test('Property 9 扩展: 平台检测的稳定性 - 运行期间保持不变', async function() {
    // 设置测试超时时间
    this.timeout(10000); // 10 秒
    
    await fc.assert(
      fc.asyncProperty(
        // 生成调用次数（减少以避免超时）
        fc.integer({ min: 5, max: 10 }),
        async (callCount) => {
          // 第一次调用
          const firstPlatform = platformDetector.getPlatform();
          
          // 多次调用并验证结果（不添加延迟以加快测试）
          for (let i = 1; i < callCount; i++) {
            const currentPlatform = platformDetector.getPlatform();
            assert.strictEqual(
              currentPlatform,
              firstPlatform,
              `平台检测在运行期间应该保持不变: 期望 ${firstPlatform}, 实际 ${currentPlatform}`
            );
          }
          
          // 验证平台是有效值
          assert.ok(
            Object.values(Platform).includes(firstPlatform),
            `平台应该是有效的枚举值，实际是 ${firstPlatform}`
          );
          
          return true;
        }
      ),
      {
        numRuns: 100,
        verbose: true,
        endOnFailure: true,
      }
    );
  });
});
