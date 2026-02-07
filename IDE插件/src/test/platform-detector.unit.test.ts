/**
 * Poter 提示词优化器 - PlatformDetector 单元测试
 * 
 * 测试平台检测器的具体功能和边界条件
 */

import * as assert from 'assert';
import { PlatformDetector, Platform, ModifierKey, platformDetector } from '../utils/platform-detector';

suite('PlatformDetector Unit Tests', () => {
  let detector: PlatformDetector;

  setup(() => {
    detector = new PlatformDetector();
  });

  suite('平台检测', () => {
    test('应该检测到有效的平台', () => {
      const platform = detector.getPlatform();
      
      // 验证平台是有效的枚举值
      assert.ok(
        Object.values(Platform).includes(platform),
        `平台应该是有效的枚举值，实际是 ${platform}`
      );
    });

    test('应该检测到当前实际运行的平台', () => {
      const platform = detector.getPlatform();
      const processPlatform = process.platform;
      
      // 验证检测结果与 process.platform 一致
      if (processPlatform === 'win32') {
        assert.strictEqual(platform, Platform.WINDOWS);
      } else if (processPlatform === 'darwin') {
        assert.strictEqual(platform, Platform.MACOS);
      } else if (processPlatform === 'linux') {
        assert.strictEqual(platform, Platform.LINUX);
      }
    });

    test('平台检测方法应该与 getPlatform() 一致', () => {
      const platform = detector.getPlatform();
      
      if (platform === Platform.MACOS) {
        assert.strictEqual(detector.isMacOS(), true);
        assert.strictEqual(detector.isWindows(), false);
        assert.strictEqual(detector.isLinux(), false);
      } else if (platform === Platform.WINDOWS) {
        assert.strictEqual(detector.isMacOS(), false);
        assert.strictEqual(detector.isWindows(), true);
        assert.strictEqual(detector.isLinux(), false);
      } else if (platform === Platform.LINUX) {
        assert.strictEqual(detector.isMacOS(), false);
        assert.strictEqual(detector.isWindows(), false);
        assert.strictEqual(detector.isLinux(), true);
      }
    });
  });

  suite('修饰键获取', () => {
    test('应该根据平台返回正确的修饰键', () => {
      const platform = detector.getPlatform();
      const modifierKey = detector.getModifierKey();
      
      if (platform === Platform.MACOS) {
        assert.strictEqual(modifierKey, ModifierKey.CMD, 'macOS 应该使用 Cmd');
      } else if (platform === Platform.WINDOWS || platform === Platform.LINUX) {
        assert.strictEqual(modifierKey, ModifierKey.CTRL, 'Windows/Linux 应该使用 Ctrl');
      }
    });

    test('修饰键应该是 Ctrl 或 Cmd', () => {
      const modifierKey = detector.getModifierKey();
      
      assert.ok(
        modifierKey === ModifierKey.CTRL || modifierKey === ModifierKey.CMD,
        `修饰键应该是 Ctrl 或 Cmd，实际是 ${modifierKey}`
      );
    });
  });

  suite('快捷键格式化', () => {
    test('应该正确格式化单个字母按键', () => {
      const shortcuts = ['Y', 'V', 'A', 'C', 'X', 'Z'];
      const modifierKey = detector.getModifierKey();
      
      shortcuts.forEach(key => {
        const formatted = detector.formatShortcut(key);
        const expected = `${modifierKey}+${key}`;
        
        assert.strictEqual(
          formatted,
          expected,
          `快捷键格式化不正确: 期望 ${expected}, 实际 ${formatted}`
        );
      });
    });

    test('应该将小写字母转换为大写', () => {
      const testCases = [
        { input: 'y', expected: 'Y' },
        { input: 'v', expected: 'V' },
        { input: 'a', expected: 'A' },
        { input: 'z', expected: 'Z' }
      ];
      
      const modifierKey = detector.getModifierKey();
      
      testCases.forEach(({ input, expected }) => {
        const formatted = detector.formatShortcut(input);
        const expectedFormatted = `${modifierKey}+${expected}`;
        
        assert.strictEqual(
          formatted,
          expectedFormatted,
          `小写字母应该转换为大写: 输入 ${input}, 期望 ${expectedFormatted}, 实际 ${formatted}`
        );
      });
    });

    test('应该保持大写字母不变', () => {
      const testCases = ['Y', 'V', 'A', 'Z'];
      const modifierKey = detector.getModifierKey();
      
      testCases.forEach(key => {
        const formatted = detector.formatShortcut(key);
        const expected = `${modifierKey}+${key}`;
        
        assert.strictEqual(
          formatted,
          expected,
          `大写字母应该保持不变: 输入 ${key}, 期望 ${expected}, 实际 ${formatted}`
        );
      });
    });

    test('格式化结果应该包含修饰键和按键', () => {
      const formatted = detector.formatShortcut('Y');
      
      // 验证格式为 "修饰键+按键"
      assert.ok(formatted.includes('+'), '格式化结果应该包含 + 分隔符');
      
      const parts = formatted.split('+');
      assert.strictEqual(parts.length, 2, '格式化结果应该包含两部分');
      
      // 验证第一部分是修饰键
      const modifierKey = detector.getModifierKey();
      assert.strictEqual(parts[0], modifierKey, '第一部分应该是修饰键');
      
      // 验证第二部分是按键
      assert.strictEqual(parts[1], 'Y', '第二部分应该是按键');
    });

    test('应该处理特殊字符按键', () => {
      // 测试一些特殊字符（虽然通常不用作快捷键，但应该能处理）
      const specialKeys = ['1', '2', '0', '-', '='];
      const modifierKey = detector.getModifierKey();
      
      specialKeys.forEach(key => {
        const formatted = detector.formatShortcut(key);
        const expected = `${modifierKey}+${key.toUpperCase()}`;
        
        assert.strictEqual(
          formatted,
          expected,
          `特殊字符应该正确格式化: 输入 ${key}, 期望 ${expected}, 实际 ${formatted}`
        );
      });
    });
  });

  suite('全局单例', () => {
    test('全局单例应该可用', () => {
      assert.ok(platformDetector, '全局单例应该存在');
      assert.ok(platformDetector instanceof PlatformDetector, '全局单例应该是 PlatformDetector 实例');
    });

    test('全局单例应该与新实例返回相同的平台', () => {
      const globalPlatform = platformDetector.getPlatform();
      const newInstance = new PlatformDetector();
      const newPlatform = newInstance.getPlatform();
      
      assert.strictEqual(
        globalPlatform,
        newPlatform,
        '全局单例和新实例应该检测到相同的平台'
      );
    });

    test('全局单例应该与新实例返回相同的修饰键', () => {
      const globalModifier = platformDetector.getModifierKey();
      const newInstance = new PlatformDetector();
      const newModifier = newInstance.getModifierKey();
      
      assert.strictEqual(
        globalModifier,
        newModifier,
        '全局单例和新实例应该返回相同的修饰键'
      );
    });
  });

  suite('边界条件', () => {
    test('应该处理空字符串按键', () => {
      const formatted = detector.formatShortcut('');
      const modifierKey = detector.getModifierKey();
      
      // 空字符串应该被转换为空字符串（大写）
      assert.strictEqual(
        formatted,
        `${modifierKey}+`,
        '空字符串应该正确处理'
      );
    });

    test('应该处理多字符按键（取第一个字符）', () => {
      // 虽然通常按键是单个字符，但测试多字符情况
      const formatted = detector.formatShortcut('ABC');
      const modifierKey = detector.getModifierKey();
      
      // 应该将整个字符串转换为大写
      assert.strictEqual(
        formatted,
        `${modifierKey}+ABC`,
        '多字符按键应该整体转换为大写'
      );
    });

    test('多次调用应该返回相同结果（幂等性）', () => {
      const key = 'Y';
      const results = [];
      
      // 调用 10 次
      for (let i = 0; i < 10; i++) {
        results.push(detector.formatShortcut(key));
      }
      
      // 验证所有结果都相同
      const firstResult = results[0];
      const allSame = results.every(result => result === firstResult);
      
      assert.strictEqual(
        allSame,
        true,
        `多次调用应该返回相同结果: ${results.join(', ')}`
      );
    });
  });

  suite('Requirements 验证', () => {
    test('Requirements 9.1: Windows/Linux 使用 Ctrl 修饰键', () => {
      const platform = detector.getPlatform();
      
      if (platform === Platform.WINDOWS || platform === Platform.LINUX) {
        const modifierKey = detector.getModifierKey();
        assert.strictEqual(
          modifierKey,
          ModifierKey.CTRL,
          'Windows/Linux 应该使用 Ctrl 修饰键'
        );
      }
    });

    test('Requirements 9.2: macOS 使用 Cmd 修饰键', () => {
      const platform = detector.getPlatform();
      
      if (platform === Platform.MACOS) {
        const modifierKey = detector.getModifierKey();
        assert.strictEqual(
          modifierKey,
          ModifierKey.CMD,
          'macOS 应该使用 Cmd 修饰键'
        );
      }
    });

    test('Requirements 9.3: 根据平台选择正确的修饰键', () => {
      const platform = detector.getPlatform();
      const modifierKey = detector.getModifierKey();
      
      // 验证修饰键与平台的对应关系
      if (platform === Platform.MACOS) {
        assert.strictEqual(modifierKey, ModifierKey.CMD);
      } else if (platform === Platform.WINDOWS || platform === Platform.LINUX) {
        assert.strictEqual(modifierKey, ModifierKey.CTRL);
      }
    });

    test('Requirements 9.4: 正确执行全选、复制、粘贴操作', () => {
      // 这个测试验证快捷键格式化是否正确
      // 实际的操作执行由 ClipboardManager 负责
      
      const selectAllShortcut = detector.formatShortcut('A');
      const copyShortcut = detector.formatShortcut('C');
      const pasteShortcut = detector.formatShortcut('V');
      
      const modifierKey = detector.getModifierKey();
      
      assert.strictEqual(selectAllShortcut, `${modifierKey}+A`, '全选快捷键应该正确');
      assert.strictEqual(copyShortcut, `${modifierKey}+C`, '复制快捷键应该正确');
      assert.strictEqual(pasteShortcut, `${modifierKey}+V`, '粘贴快捷键应该正确');
    });
  });
});
