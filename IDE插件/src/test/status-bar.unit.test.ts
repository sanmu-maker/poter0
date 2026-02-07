/**
 * Poter 提示词优化器 - StatusBar 单元测试
 * 
 * Requirements: 7.1, 7.3, 7.4
 */

import * as assert from 'assert';
import { StatusBar } from '../ui/status-bar';
import { OptimizationState } from '../types';

suite('StatusBar 单元测试', () => {

  /**
   * 测试按钮创建
   * Requirements: 7.1
   */
  test('应该成功创建状态栏按钮', () => {
    const statusBar = new StatusBar();

    try {
      // 验证按钮已创建
      const statusBarItem = (statusBar as any).statusBarItem;
      assert.ok(statusBarItem, '状态栏按钮应该被创建');

      // 验证默认状态
      assert.ok(statusBarItem.text.includes('Poter'), '按钮文本应该包含 Poter');
      assert.strictEqual(statusBarItem.command, 'poter.openTemplateManager', '默认命令应该是打开配置');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试按钮显示和隐藏
   * Requirements: 7.1
   */
  test('应该能够显示和隐藏按钮', () => {
    const statusBar = new StatusBar();

    try {
      // 测试显示
      statusBar.show();
      // 注意：由于 VSCode API 的限制，我们无法直接验证可见性
      // 但可以确保方法调用不会抛出错误

      // 测试隐藏
      statusBar.hide();

      // 再次显示
      statusBar.show();

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试状态切换 - 默认状态
   * Requirements: 7.3, 7.4
   */
  test('应该正确设置默认状态', () => {
    const statusBar = new StatusBar();

    try {
      // 设置为非加载状态
      statusBar.setLoading(false);

      const statusBarItem = (statusBar as any).statusBarItem;
      const isLoading = (statusBar as any).isLoading;

      // 验证状态
      assert.strictEqual(isLoading, false, '应该不处于加载状态');
      assert.ok(statusBarItem.text.includes('Poter'), '应该显示 Poter 文本');
      assert.ok(!statusBarItem.text.includes('sync~spin'), '不应该显示加载图标');
      assert.strictEqual(statusBarItem.command, 'poter.openTemplateManager', '应该绑定打开配置命令');
      assert.strictEqual(statusBarItem.backgroundColor, undefined, '背景色应该是默认值');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试状态切换 - 加载状态
   * Requirements: 7.3, 7.4
   */
  test('应该正确设置加载状态', () => {
    const statusBar = new StatusBar();

    try {
      // 设置为加载状态
      statusBar.setLoading(true);

      const statusBarItem = (statusBar as any).statusBarItem;
      const isLoading = (statusBar as any).isLoading;

      // 验证状态
      assert.strictEqual(isLoading, true, '应该处于加载状态');
      assert.ok(statusBarItem.text.includes('sync~spin'), '应该显示加载图标');
      assert.ok(statusBarItem.text.includes('Poter'), '应该显示 Poter 文本');
      assert.strictEqual(statusBarItem.command, 'poter.cancel', '应该绑定取消命令');
      assert.ok(statusBarItem.backgroundColor, '背景色应该被设置');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试状态切换 - 来回切换
   * Requirements: 7.3, 7.4
   */
  test('应该能够在加载和默认状态之间切换', () => {
    const statusBar = new StatusBar();

    try {
      // 初始状态应该是默认状态
      let isLoading = (statusBar as any).isLoading;
      assert.strictEqual(isLoading, false, '初始应该是默认状态');

      // 切换到加载状态
      statusBar.setLoading(true);
      isLoading = (statusBar as any).isLoading;
      assert.strictEqual(isLoading, true, '应该切换到加载状态');

      // 切换回默认状态
      statusBar.setLoading(false);
      isLoading = (statusBar as any).isLoading;
      assert.strictEqual(isLoading, false, '应该切换回默认状态');

      // 再次切换到加载状态
      statusBar.setLoading(true);
      isLoading = (statusBar as any).isLoading;
      assert.strictEqual(isLoading, true, '应该再次切换到加载状态');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试根据优化状态更新 - 空闲状态
   * Requirements: 7.3, 7.4
   */
  test('应该在空闲状态下显示默认状态', () => {
    const statusBar = new StatusBar();

    try {
      statusBar.updateState(OptimizationState.IDLE);

      const isLoading = (statusBar as any).isLoading;
      assert.strictEqual(isLoading, false, '空闲状态应该显示默认状态');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试根据优化状态更新 - 进行中状态
   * Requirements: 7.3, 7.4
   */
  test('应该在进行中状态下显示加载状态', () => {
    const statusBar = new StatusBar();

    try {
      // 测试各种进行中的状态
      const progressStates = [
        OptimizationState.SELECTING,
        OptimizationState.COPYING,
        OptimizationState.BUILDING_PROMPT,
        OptimizationState.CALLING_API,
        OptimizationState.PARSING_RESPONSE,
        OptimizationState.PASTING
      ];

      for (const state of progressStates) {
        statusBar.updateState(state);
        const isLoading = (statusBar as any).isLoading;
        assert.strictEqual(isLoading, true, `状态 ${state} 应该显示加载状态`);
      }

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试根据优化状态更新 - 完成状态
   * Requirements: 7.3, 7.4
   */
  test('应该在完成状态下显示默认状态', () => {
    const statusBar = new StatusBar();

    try {
      // 先设置为加载状态
      statusBar.setLoading(true);
      assert.strictEqual((statusBar as any).isLoading, true, '应该处于加载状态');

      // 更新为完成状态
      statusBar.updateState(OptimizationState.COMPLETED);

      const isLoading = (statusBar as any).isLoading;
      assert.strictEqual(isLoading, false, '完成状态应该显示默认状态');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试根据优化状态更新 - 取消状态
   * Requirements: 7.3, 7.4
   */
  test('应该在取消状态下显示默认状态', () => {
    const statusBar = new StatusBar();

    try {
      // 先设置为加载状态
      statusBar.setLoading(true);
      assert.strictEqual((statusBar as any).isLoading, true, '应该处于加载状态');

      // 更新为取消状态
      statusBar.updateState(OptimizationState.CANCELLED);

      const isLoading = (statusBar as any).isLoading;
      assert.strictEqual(isLoading, false, '取消状态应该显示默认状态');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试根据优化状态更新 - 错误状态
   * Requirements: 7.3, 7.4
   */
  test('应该在错误状态下显示默认状态', () => {
    const statusBar = new StatusBar();

    try {
      // 先设置为加载状态
      statusBar.setLoading(true);
      assert.strictEqual((statusBar as any).isLoading, true, '应该处于加载状态');

      // 更新为错误状态
      statusBar.updateState(OptimizationState.ERROR);

      const isLoading = (statusBar as any).isLoading;
      assert.strictEqual(isLoading, false, '错误状态应该显示默认状态');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试点击事件处理器注册
   * Requirements: 7.1
   */
  test('应该能够注册点击事件处理器', () => {
    const statusBar = new StatusBar();

    try {
      let clicked = false;
      const callback = () => {
        clicked = true;
      };

      // 注册回调
      statusBar.onClick(callback);

      // 验证回调已注册
      const registeredCallback = (statusBar as any).clickCallback;
      assert.ok(registeredCallback, '回调应该被注册');

      // 手动调用回调验证
      registeredCallback();
      assert.strictEqual(clicked, true, '回调应该被执行');

    } finally {
      statusBar.dispose();
    }
  });

  /**
   * 测试资源释放
   * Requirements: 7.1
   */
  test('应该能够正确释放资源', () => {
    const statusBar = new StatusBar();

    // 调用 dispose 不应该抛出错误
    assert.doesNotThrow(() => {
      statusBar.dispose();
    }, '释放资源不应该抛出错误');
  });

  /**
   * 测试多次释放资源
   * Requirements: 7.1
   */
  test('应该能够多次调用 dispose 而不出错', () => {
    const statusBar = new StatusBar();

    // 多次调用 dispose 不应该抛出错误
    assert.doesNotThrow(() => {
      statusBar.dispose();
      statusBar.dispose();
      statusBar.dispose();
    }, '多次释放资源不应该抛出错误');
  });

});
