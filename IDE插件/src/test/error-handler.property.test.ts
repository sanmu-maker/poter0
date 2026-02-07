/**
 * Poter 提示词优化器 - ErrorHandler 属性测试
 * Feature: prompt-optimizer, Property 11: 错误处理的一致性
 * Validates: Requirements 11.1, 11.2, 11.5
 */

import * as assert from 'assert';
import * as fc from 'fast-check';
import * as vscode from 'vscode';
import { ErrorHandler } from '../utils/error-handler';
import { OptimizationState, ErrorContext } from '../types';
import {
  ConfigurationError,
  NetworkError,
  APIError,
  ClipboardError,
  ParsingError
} from '../utils/errors';

suite('ErrorHandler Property Tests', () => {
  let errorHandler: ErrorHandler;

  setup(() => {
    errorHandler = new ErrorHandler();
  });

  teardown(() => {
    errorHandler.dispose();
  });

  /**
   * Property 11: 错误处理的一致性
   * 
   * 对于任何优化流程中的错误（API 失败、剪贴板错误、解析错误），
   * 系统应该显示包含错误类型和原因的通知消息，记录错误日志，
   * 并将流程状态设置为错误状态。
   */
  test('Property 11: 错误处理的一致性', () => {
    // 生成器：错误类型
    const errorTypeArb = fc.constantFrom(
      'ConfigurationError',
      'NetworkError',
      'APIError',
      'ClipboardError',
      'ParsingError',
      'UnknownError'
    );

    // 生成器：错误消息
    const errorMessageArb = fc.string({ minLength: 1, maxLength: 100 });

    // 生成器：操作名称
    const operationArb = fc.constantFrom(
      'sendRequest',
      'readClipboard',
      'writeClipboard',
      'parseResponse',
      'validateConfig',
      'buildPrompt'
    );

    // 生成器：优化状态
    const stateArb = fc.constantFrom(
      OptimizationState.IDLE,
      OptimizationState.SELECTING,
      OptimizationState.COPYING,
      OptimizationState.BUILDING_PROMPT,
      OptimizationState.CALLING_API,
      OptimizationState.PARSING_RESPONSE,
      OptimizationState.PASTING
    );

    fc.assert(
      fc.property(
        fc.record({
          errorType: errorTypeArb,
          errorMessage: errorMessageArb,
          operation: operationArb,
          state: stateArb,
          statusCode: fc.option(fc.integer({ min: 400, max: 599 })),
          additionalInfo: fc.option(fc.object())
        }),
        (data) => {
          // 创建对应类型的错误对象
          let error: Error;
          switch (data.errorType) {
            case 'ConfigurationError':
              error = new ConfigurationError(data.errorMessage);
              break;
            case 'NetworkError':
              error = new NetworkError(data.errorMessage, data.statusCode || undefined);
              break;
            case 'APIError':
              error = new APIError(data.errorMessage, data.statusCode || 500);
              break;
            case 'ClipboardError':
              error = new ClipboardError(data.errorMessage);
              break;
            case 'ParsingError':
              error = new ParsingError(data.errorMessage);
              break;
            default:
              error = new Error(data.errorMessage);
          }

          // 创建错误上下文
          const context: ErrorContext = {
            operation: data.operation,
            state: data.state,
            timestamp: Date.now(),
            additionalInfo: data.additionalInfo || undefined
          };

          // Mock vscode.window.showErrorMessage
          let errorMessageShown = false;
          let shownMessage = '';
          const originalShowErrorMessage = vscode.window.showErrorMessage;
          (vscode.window as any).showErrorMessage = (message: string) => {
            errorMessageShown = true;
            shownMessage = message;
            return Promise.resolve(undefined);
          };

          try {
            // 执行错误处理
            errorHandler.handleError(error, context);

            // 验证 1: 应该显示错误消息
            assert.strictEqual(
              errorMessageShown,
              true,
              '应该显示错误消息'
            );

            // 验证 2: 错误消息应该包含错误类型信息
            const messageContainsType =
              shownMessage.includes('配置错误') ||
              shownMessage.includes('网络错误') ||
              shownMessage.includes('API 错误') ||
              shownMessage.includes('剪贴板错误') ||
              shownMessage.includes('解析错误') ||
              shownMessage.includes('未知错误');

            assert.strictEqual(
              messageContainsType,
              true,
              '错误消息应该包含错误类型信息'
            );

            // 验证 3: 错误消息应该包含原始错误消息
            assert.strictEqual(
              shownMessage.includes(data.errorMessage),
              true,
              '错误消息应该包含原始错误消息'
            );

            // 验证 4: 对于特定错误类型，应该提供相应的指导
            if (error instanceof ConfigurationError) {
              assert.strictEqual(
                shownMessage.includes('配置面板'),
                true,
                'ConfigurationError 应该引导用户打开配置面板'
              );
            } else if (error instanceof NetworkError) {
              assert.strictEqual(
                shownMessage.includes('网络连接') || shownMessage.includes('API 配置'),
                true,
                'NetworkError 应该建议检查网络连接和 API 配置'
              );
            } else if (error instanceof APIError) {
              assert.strictEqual(
                shownMessage.includes('API 密钥') || shownMessage.includes('配额'),
                true,
                'APIError 应该建议检查 API 密钥和配额'
              );
            } else if (error instanceof ClipboardError) {
              assert.strictEqual(
                shownMessage.includes('系统权限'),
                true,
                'ClipboardError 应该建议检查系统权限'
              );
            } else if (error instanceof ParsingError) {
              assert.strictEqual(
                shownMessage.includes('开发者') || shownMessage.includes('报告'),
                true,
                'ParsingError 应该建议联系开发者'
              );
            }
          } finally {
            // 恢复原始方法
            (vscode.window as any).showErrorMessage = originalShowErrorMessage;
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 11: 错误日志记录的完整性', () => {
    // 生成器：错误数据
    const errorDataArb = fc.record({
      errorMessage: fc.string({ minLength: 1, maxLength: 100 }),
      operation: fc.string({ minLength: 1, maxLength: 50 }),
      state: fc.constantFrom(...Object.values(OptimizationState)),
      additionalInfo: fc.option(fc.object())
    });

    fc.assert(
      fc.property(errorDataArb, (data) => {
        const error = new Error(data.errorMessage);
        const context: ErrorContext = {
          operation: data.operation,
          state: data.state as OptimizationState,
          timestamp: Date.now(),
          additionalInfo: data.additionalInfo || undefined
        };

        // Mock vscode.window.showErrorMessage
        const originalShowErrorMessage = vscode.window.showErrorMessage;
        (vscode.window as any).showErrorMessage = () => Promise.resolve(undefined);

        try {
          errorHandler.handleError(error, context);

          const logContent = errorHandler.getLastLogMessage();

          // 验证日志被记录
          assert.strictEqual(logContent.length > 0, true, '应该记录错误日志');

          // 验证日志包含关键信息
          assert.strictEqual(
            logContent.includes(data.operation),
            true,
            '日志应该包含操作名称'
          );
          assert.strictEqual(
            logContent.includes(data.state),
            true,
            '日志应该包含状态信息'
          );
          assert.strictEqual(
            logContent.includes(data.errorMessage),
            true,
            '日志应该包含错误消息'
          );
        } finally {
          // 恢复原始方法
          (vscode.window as any).showErrorMessage = originalShowErrorMessage;
        }
      }),
      { numRuns: 100 }
    );
  });
});
