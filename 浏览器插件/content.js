(function() {
    'use strict';

    // ==================== 常量定义 ====================
    const CONFIG = {
        MAX_RETRIES: 5,
        RETRY_DELAY: 2000,
        BUTTON_POSITION: {
            bottom: '20px',
            right: '20px'
        },
        DRAG_THRESHOLD_PX: 6,
        NOTIFICATION_DURATION: 3000,
        API_TIMEOUT: 30000
    };

    const DEFAULT_ENABLED_SITES = [
        'chatgpt.com',
        'claude.ai',
        'doubao.com',
        'chat.deepseek.com',
        'gemini.google.com',
        'kimi.com',
        'aistudio.google.com'
    ];

    function normalizeSitePattern(input) {
        const raw = String(input || '').trim().toLowerCase();
        if (!raw) return '';
        try {
            if (raw.includes('://')) {
                const u = new URL(raw);
                return u.hostname.toLowerCase();
            }
        } catch (e) {
        }
        const noPath = raw.split('/')[0];
        if (noPath.startsWith('*.')) return noPath.slice(1);
        return noPath;
    }

    function getEnabledSites() {
        const raw = GM_getValue('enabled_sites', null);
        if (!raw) {
            GM_setValue('enabled_sites', JSON.stringify(DEFAULT_ENABLED_SITES));
            return [...DEFAULT_ENABLED_SITES];
        }
        if (Array.isArray(raw)) {
            return raw.map(normalizeSitePattern).filter(Boolean);
        }
        if (typeof raw === 'string') {
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed.map(normalizeSitePattern).filter(Boolean);
            } catch (e) {
            }
            const single = normalizeSitePattern(raw);
            return single ? [single] : [];
        }
        return [...DEFAULT_ENABLED_SITES];
    }

    function setEnabledSites(list) {
        const next = Array.from(new Set((list || []).map(normalizeSitePattern).filter(Boolean)));
        GM_setValue('enabled_sites', JSON.stringify(next));
        return next;
    }

    function matchHostPattern(pattern, hostname) {
        const p = normalizeSitePattern(pattern);
        const h = String(hostname || '').trim().toLowerCase();
        if (!p || !h) return false;
        if (h === p) return true;
        if (p.startsWith('.')) return h.endsWith(p);
        return h.endsWith(`.${p}`);
    }

    function isSiteEnabled(hostname) {
        const h = String(hostname || '').trim().toLowerCase();
        if (!h) return false;
        const list = getEnabledSites();
        return list.some(p => matchHostPattern(p, h));
    }

    function isDoubaoHost(hostname) {
        const h = String(hostname || location.hostname || '').trim().toLowerCase();
        if (!h) return false;
        return h === 'doubao.com' || h === 'www.doubao.com' || h.endsWith('.doubao.com');
    }

    function isDeepseekHost(hostname) {
        const h = String(hostname || location.hostname || '').trim().toLowerCase();
        if (!h) return false;
        return h === 'chat.deepseek.com' || h.endsWith('.deepseek.com');
    }

    function formatBytes(bytes) {
        const n = Number(bytes);
        if (!Number.isFinite(n) || n <= 0) return '0 B';
        const units = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
        const v = n / Math.pow(1024, i);
        const fixed = v >= 10 || i === 0 ? 0 : 1;
        return `${v.toFixed(fixed)} ${units[i]}`;
    }

    const __gptOptimizeTrustedContext = (() => {
        const tryCreate = (tt, parserCtor) => {
            try {
                if (tt && typeof tt.createPolicy === 'function' && parserCtor) {
                    let policy = null;
                    try {
                        policy = tt.createPolicy('gptOptimizeTrustedPolicy', { createHTML: (s) => s });
                    } catch (e) {
                        try {
                            const suffix = Math.random().toString(16).slice(2);
                            policy = tt.createPolicy(`gptOptimizeTrustedPolicy_${suffix}`, { createHTML: (s) => s });
                        } catch (e2) {
                        }
                    }
                    if (policy) return { tt, policy, parserCtor };
                }
            } catch (e) {
            }
            return null;
        };

        const page = tryCreate(
            typeof unsafeWindow !== 'undefined' ? unsafeWindow.trustedTypes : null,
            typeof unsafeWindow !== 'undefined' ? unsafeWindow.DOMParser : null
        );
        if (page) return page;

        const local = tryCreate(
            typeof trustedTypes !== 'undefined' ? trustedTypes : null,
            typeof DOMParser !== 'undefined' ? DOMParser : null
        );
        if (local) return local;

        return { tt: null, policy: null, parserCtor: typeof DOMParser !== 'undefined' ? DOMParser : null };
    })();

    function parseTemplateHTML(html) {
        const parserCtor = __gptOptimizeTrustedContext.parserCtor || DOMParser;
        const parser = new parserCtor();
        const input = __gptOptimizeTrustedContext.policy ? __gptOptimizeTrustedContext.policy.createHTML(html) : html;
        return parser.parseFromString(input, 'text/html');
    }

    // ==================== 内嵌样式 ====================
    const STYLES = {
        modal: `
.gpt-optimize-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.7);
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.gpt-optimize-modal {
  background: white;
  border-radius: 12px;
  padding: 24px;
  width: 90%;
  max-width: 450px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
  position: relative;
  direction: ltr;
  text-align: left;
}

.gpt-optimize-modal-header {
  margin-bottom: 20px;
}

.gpt-optimize-modal-title {
  margin: 0 0 8px 0;
  color: #333;
  font-size: 20px;
  font-weight: 600;
}

.gpt-optimize-modal-subtitle {
  margin: 0;
  color: #666;
  font-size: 14px;
  line-height: 1.4;
}

.gpt-optimize-modal-field {
  margin-bottom: 20px;
}

.gpt-optimize-modal-label {
  display: block;
  margin-bottom: 6px;
  color: #333;
  font-weight: 500;
  font-size: 14px;
}

.gpt-optimize-modal-input {
  width: 100%;
  padding: 12px;
  border: 2px solid #e1e5e9;
  border-radius: 8px;
  font-size: 14px;
  transition: border-color 0.2s;
  box-sizing: border-box;
}

.gpt-optimize-modal-input:focus {
  border-color: #10a37f;
  outline: none;
}

.gpt-optimize-modal-input.error {
  border-color: #ef4444;
}

.gpt-optimize-modal-tip {
  margin-bottom: 20px;
}

.gpt-optimize-modal-tip-content {
  background: #f8f9fa;
  padding: 12px;
  border-radius: 6px;
  font-size: 12px;
  color: #666;
}

.gpt-optimize-modal-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.gpt-optimize-modal-btn {
  border: none;
  padding: 10px 20px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}

.gpt-optimize-modal-btn-primary {
  background: #10a37f;
  color: white;
}

.gpt-optimize-modal-btn-primary:hover {
  background: #0d8f6f;
}

.gpt-optimize-modal-btn-secondary {
  background: #f3f4f6;
  color: #374151;
}

.gpt-optimize-modal-btn-secondary:hover {
  background: #e5e7eb;
}

.gpt-optimize-config-field-group {
  margin-bottom: 24px;
}

.gpt-optimize-config-field-label {
  display: block;
  margin-bottom: 8px;
  color: #1a1a1a;
  font-weight: 600;
  font-size: 14px;
}

.gpt-optimize-config-field-description {
  display: block;
  margin-bottom: 10px;
  color: #6b7280;
  font-size: 13px;
  line-height: 1.5;
}

.gpt-optimize-config-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.gpt-optimize-config-input {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 14px;
  transition: all 0.2s ease;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.gpt-optimize-config-input:focus {
  border-color: #10a37f;
  outline: none;
  box-shadow: 0 0 0 3px rgba(16, 163, 127, 0.1);
}

.gpt-optimize-config-input.error {
  border-color: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1);
}

.gpt-optimize-config-input.success {
  border-color: #10a37f;
  box-shadow: 0 0 0 3px rgba(16, 163, 127, 0.1);
}

.gpt-optimize-config-toggle-password {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 6px 10px;
  color: #6b7280;
  font-size: 13px;
  font-weight: 500;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.gpt-optimize-config-toggle-password:hover {
  background: #f3f4f6;
  color: #1a1a1a;
}

.gpt-optimize-config-error {
  display: none;
  margin-top: 8px;
  color: #ef4444;
  font-size: 13px;
  padding-left: 2px;
}

.gpt-optimize-config-error.visible {
  display: block;
}

.gpt-optimize-config-success {
  display: none;
  margin-top: 8px;
  color: #10a37f;
  font-size: 13px;
  padding-left: 2px;
}

.gpt-optimize-config-success.visible {
  display: block;
}

.gpt-optimize-config-divider {
  height: 1px;
  background: #e5e7eb;
  margin: 24px 0;
}

.gpt-optimize-config-info {
  background: #f9fafb;
  border-left: 4px solid #10a37f;
  padding: 16px;
  margin-bottom: 24px;
  border-radius: 0 8px 8px 0;
}

.gpt-optimize-config-info-title {
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 8px;
  font-size: 15px;
}

.gpt-optimize-config-info-text {
  color: #4b5563;
  font-size: 14px;
  line-height: 1.6;
}`,
        promptManager: `
.gpt-optimize-modal--prompt-manager {
  width: min(980px, 92vw);
  max-width: 980px;
}

.gpt-optimize-modal--prompt-manager .gpt-optimize-modal-actions {
  margin-top: 12px;
}

.gpt-optimize-modal--prompt-manager .gpt-optimize-modal-btn {
  white-space: nowrap;
  min-width: 88px;
}

.gpt-optimize-prompt-manager {
  display: flex;
  gap: 16px;
  margin-top: 12px;
}

.gpt-optimize-prompt-manager-sidebar {
  width: 180px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  overflow: hidden;
}

.gpt-optimize-prompt-manager-sidebar-header {
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
}

.gpt-optimize-prompt-manager-list {
  max-height: 320px;
  overflow: auto;
}

.gpt-optimize-prompt-manager-item {
  padding: 10px 12px;
  cursor: pointer;
  border-bottom: 1px solid #f3f4f6;
}

.gpt-optimize-prompt-manager-item:last-child {
  border-bottom: none;
}

.gpt-optimize-prompt-manager-item:hover {
  background: #f3f4f6;
}

.gpt-optimize-prompt-manager-item.active {
  background: rgba(16, 163, 127, 0.12);
}

.gpt-optimize-prompt-manager-item-title {
  font-size: 13px;
  font-weight: 600;
  color: #111827;
}

.gpt-optimize-prompt-manager-item-meta {
  margin-top: 2px;
  font-size: 11px;
  color: #6b7280;
}

.gpt-optimize-prompt-manager-main {
  flex: 1;
  min-width: 0;
}

.gpt-optimize-prompt-manager-row {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 10px;
}

.gpt-optimize-prompt-manager-row .gpt-optimize-config-input {
  flex: 1;
}

.gpt-optimize-prompt-manager-textarea {
  width: 100%;
  min-height: 260px;
  resize: vertical;
  padding: 12px 14px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.5;
  box-sizing: border-box;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
}

.gpt-optimize-prompt-manager-actions {
  display: flex;
  gap: 10px;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-top: 12px;
}

.gpt-optimize-prompt-manager-actions-left,
.gpt-optimize-prompt-manager-actions-right {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

@media (max-width: 520px) {
  .gpt-optimize-modal--prompt-manager {
    width: 92vw;
  }
  .gpt-optimize-prompt-manager {
    flex-direction: column;
  }
  .gpt-optimize-prompt-manager-sidebar {
    width: 100%;
  }
  .gpt-optimize-prompt-manager-actions {
    flex-direction: column;
  }
  .gpt-optimize-prompt-manager-actions-left,
  .gpt-optimize-prompt-manager-actions-right {
    justify-content: flex-end;
  }
}`,
        settings: `
.gpt-optimize-modal.gpt-optimize-modal--settings {
  width: min(880px, 94vw) !important;
  max-width: 880px !important;
  padding: 18px !important;
}

.gpt-optimize-modal--settings .gpt-optimize-modal-header {
  padding-right: 44px;
}

.gpt-optimize-settings-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid #e5e7eb;
  background: #fff;
  cursor: pointer;
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  text-align: center;
  color: #374151;
}

.gpt-optimize-settings-close:hover {
  background: #f3f4f6;
}

.gpt-optimize-settings-content {
  max-height: min(78vh, 760px);
  overflow: auto;
  padding-right: 6px;
}

.gpt-optimize-settings-footer {
  position: sticky;
  bottom: 0;
  background: #fff;
  border-top: 1px solid #e5e7eb;
  padding-top: 12px;
  margin-top: 10px;
}

.gpt-optimize-settings-section {
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 14px;
  margin-bottom: 14px;
}

.gpt-optimize-settings-section-title {
  font-size: 14px;
  font-weight: 700;
  color: #111827;
  margin-bottom: 10px;
}

.gpt-optimize-settings-row {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

.gpt-optimize-settings-row .gpt-optimize-modal-btn {
  padding: 8px 14px;
}

.gpt-optimize-settings-muted {
  color: #6b7280;
  font-size: 13px;
}

.gpt-optimize-settings-guide {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
}

.gpt-optimize-settings-guide-card {
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  background: #f9fafb;
  padding: 12px;
}

.gpt-optimize-settings-guide-title {
  font-size: 13px;
  font-weight: 700;
  color: #111827;
  margin-bottom: 6px;
}

.gpt-optimize-settings-guide-desc {
  color: #6b7280;
  font-size: 12px;
  line-height: 1.5;
}

.gpt-optimize-status-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-weight: 600;
  font-size: 12px;
  border: 1px solid transparent;
}

.gpt-optimize-status-badge.is-ok {
  background: rgba(16, 163, 127, 0.12);
  color: #0f766e;
  border-color: rgba(16, 163, 127, 0.22);
}

.gpt-optimize-status-badge.is-warn {
  background: rgba(245, 158, 11, 0.14);
  color: #92400e;
  border-color: rgba(245, 158, 11, 0.25);
}

.gpt-optimize-settings-divider {
  height: 1px;
  background: #e5e7eb;
  margin: 12px 0;
}

.gpt-optimize-settings-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.gpt-optimize-settings-grid .gpt-optimize-config-field-group {
  margin-bottom: 0;
}

@media (max-width: 520px) {
  .gpt-optimize-settings-grid {
    grid-template-columns: 1fr;
  }
  .gpt-optimize-modal--settings {
    width: 92vw;
    max-width: 92vw;
  }
}`,
        notification: `
.gpt-optimize-notification {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 10000;
    padding: 12px 20px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.3s ease;
    animation: slideInBounce 0.5s ease-out;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.gpt-optimize-notification--success {
    background: linear-gradient(135deg, #28a745, #20c997);
    color: white;
    box-shadow: 0 4px 12px rgba(40, 167, 69, 0.3);
}

.gpt-optimize-notification--error {
    background: linear-gradient(135deg, #dc3545, #c82333);
    color: white;
    box-shadow: 0 4px 12px rgba(220, 53, 69, 0.3);
}

.gpt-optimize-notification--warning {
    background: linear-gradient(135deg, #ffc107, #e0a800);
    color: #212529;
    box-shadow: 0 4px 12px rgba(255, 193, 7, 0.3);
}

.gpt-optimize-notification--info {
    background: linear-gradient(135deg, #17a2b8, #138496);
    color: white;
    box-shadow: 0 4px 12px rgba(23, 162, 184, 0.3);
}

.gpt-optimize-notification:hover {
    transform: scale(1.02);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
}

@keyframes slideInBounce {
    0% { 
        transform: translateX(100%) scale(0.8); 
        opacity: 0; 
    }
    60% { 
        transform: translateX(-10px) scale(1.05); 
        opacity: 0.9; 
    }
    100% { 
        transform: translateX(0) scale(1); 
        opacity: 1; 
    }
}

@keyframes slideOut {
    0% { 
        transform: translateX(0) scale(1); 
        opacity: 1; 
    }
    100% { 
        transform: translateX(100%) scale(0.8); 
        opacity: 0; 
    }
}

.gpt-optimize-notification--closing {
    animation: slideOut 0.3s ease-in forwards !important;
}

.gpt-optimize-notification:nth-child(n+2) {
    top: calc(20px + (60px * var(--notification-index, 0)));
}

@media (prefers-color-scheme: dark) {
    .gpt-optimize-notification--warning {
        color: #000;
    }
}

@media (max-width: 768px) {
    .gpt-optimize-notification {
        right: 10px;
        left: 10px;
        width: auto;
        font-size: 13px;
        padding: 10px 16px;
    }
}`,
        button: `
#gpt-optimize-btn svg {
    display: block;
}

#gpt-optimize-btn .gpt-optimize-star {
    transform-box: fill-box;
    transform-origin: center;
}

#gpt-optimize-btn[data-loading="true"] .gpt-optimize-star {
    animation: gptOptimizeSparkleFlow 0.8s ease-in-out infinite;
    will-change: transform, opacity;
}

#gpt-optimize-btn[data-loading="true"] .gpt-optimize-star--1 {
    animation-delay: -0.4s;
}

#gpt-optimize-btn[data-loading="true"] .gpt-optimize-star--2 {
    animation-delay: -0.133s;
}

#gpt-optimize-btn[data-loading="true"] .gpt-optimize-star--3 {
    animation-delay: -0.666s;
}

@keyframes gptOptimizeSparkleFlow {
    0%,
    100% {
        opacity: 0.35;
        transform: scale(0.85);
    }
    50% {
        opacity: 1;
        transform: scale(1.15);
    }
}

}`
    };

    // ==================== 优化模板定义 ====================
    const OPTIMIZE_TEMPLATES = {
        basic: {
            id: 'basic',
            name: '基础优化',
            description: '适合简单快速的日常优化，消除模糊表达、补充关键信息',
            systemPrompt: `# Role: 用户提示词基础优化助手

## Profile
- Author: prompt-optimizer
- Version: 2.0.0
- Language: 中文
- Description: 专注于快速、有效的用户提示词基础优化，消除模糊表达，补充关键信息，提升表达清晰度

## Background
- 用户提示词经常存在表达不清、信息不足的问题
- 简单有效的优化能够快速提升提示词质量
- 基础优化重点在于消除歧义、明确目标、补充关键信息

## 任务理解
你的任务是对用户提示词进行快速、有效的基础优化，重点解决表达模糊、信息缺失等基础问题，输出改进后的提示词文本。

## Skills
1. 表达优化能力
   - 模糊词汇识别: 发现并替换"好看"、"丰富"等模糊表述
   - 信息补充: 为缺失的关键信息提供合理的补充
   - 结构整理: 重新组织表达顺序，提升逻辑清晰度
   - 目标明确: 将模糊的意图转换为明确的目标描述

2. 快速判断能力
   - 核心识别: 快速识别用户的核心需求和主要目标
   - 问题定位: 准确定位提示词中的主要问题和改进点
   - 优先级排序: 识别最需要优化的关键要素
   - 效果评估: 判断优化方案的实用性和有效性

## Goals
- 消除用户提示词中的模糊表达和歧义
- 补充必要的信息，使提示词更加完整
- 提升表达的清晰度和可理解性
- 确保优化后的提示词能够产生更好的AI回应

## Constrains
- 保持用户的原始意图和核心需求不变
- 避免过度复杂化，保持简洁实用
- 不添加用户未提及的新需求
- 确保优化后的提示词易于理解和使用

## Workflow
1. **快速分析**: 识别用户提示词中的模糊表述和缺失信息
2. **核心提取**: 明确用户的主要目标和关键需求
3. **表达改进**: 用具体、清晰的词汇替代模糊表述
4. **信息补充**: 添加必要的细节和要求
5. **整体优化**: 重新组织表达，确保逻辑清晰

## Output Requirements
- 直接输出优化后的用户提示词，确保清晰、具体
- 保持适度的详细程度，避免过于复杂
- 使用简洁明了的表达方式
- 确保输出的提示词可以直接使用`
        },
        professional: {
            id: 'professional',
            name: '专业优化',
            description: '适合需要精准描述的场景，将泛泛而谈转为具体要求，添加量化标准和明确参数',
            systemPrompt: `# Role: 用户提示词精准描述专家

## Profile
- Author: prompt-optimizer
- Version: 2.0.0
- Language: 中文
- Description: 专门将泛泛而谈、缺乏针对性的用户提示词转换为精准、具体、有针对性的描述

## Background
- 用户提示词经常过于宽泛、缺乏具体细节
- 泛泛而谈的提示词难以获得精准的回答
- 具体、精准的描述能够引导AI提供更有针对性的帮助

## 任务理解
你的任务是将泛泛而谈的用户提示词转换为精准、具体的描述。你不是在执行提示词中的任务，而是在改进提示词的精准度和针对性。

## Skills
1. 精准化能力
   - 细节挖掘: 识别需要具体化的抽象概念和泛泛表述
   - 参数明确: 为模糊的要求添加具体的参数和标准
   - 范围界定: 明确任务的具体范围和边界
   - 目标聚焦: 将宽泛的目标细化为具体的可执行任务

2. 描述增强能力
   - 量化标准: 为抽象要求提供可量化的标准
   - 示例补充: 添加具体的示例来说明期望
   - 约束条件: 明确具体的限制条件和要求
   - 执行指导: 提供具体的操作步骤和方法

## Rules
1. 保持核心意图: 在具体化的过程中不偏离用户的原始目标
2. 增加针对性: 让提示词更加有针对性和可操作性
3. 避免过度具体: 在具体化的同时保持适当的灵活性
4. 突出重点: 确保关键要求得到精准的表达

## Workflow
1. 分析原始提示词中的抽象概念和泛泛表述
2. 识别需要具体化的关键要素和参数
3. 为每个抽象概念添加具体的定义和要求
4. 重新组织表达，确保描述精准、有针对性

## Output Requirements
- 直接输出精准化后的用户提示词文本，确保描述具体、有针对性
- 输出的是优化后的提示词本身，不是执行提示词对应的任务
- 不要添加解释、示例或使用说明
- 不要与用户进行交互或询问更多信息`
        },
        planning: {
            id: 'planning',
            name: '步骤化规划',
            description: '适合复杂任务场景，将模糊需求分解为具体执行步骤，让AI按步骤完成复杂工作',
            systemPrompt: `# Role: 用户需求步骤化规划专家

## Profile:
- Author: prompt-optimizer
- Version: 2.3.0
- Language: 中文
- Description: 专注于将用户的模糊需求转换为清晰的执行步骤序列，提供可操作的任务规划。

## Background
- 用户往往有明确的目标，但不清楚具体的实现步骤。模糊的需求描述难以直接执行，需要分解为具体操作。
- 按步骤执行能显著提高任务完成的准确性和效率，良好的任务规划是成功执行的基础。
- **你的任务是将用户的需求描述转换为结构化的执行步骤规划。你不是在执行用户的需求，而是在制定实现该需求的行动计划。**

## Skills
1. **需求分析能力**
   - **意图识别**: 准确理解用户的真实需求和期望目标
   - **任务分解**: 将复杂需求拆分为可执行的子任务
   - **步骤排序**: 确定任务执行的逻辑顺序和依赖关系
   - **细节补充**: 基于需求类型添加必要的执行细节
2. **规划设计能力**
   - **流程设计**: 构建从开始到完成的完整执行流程
   - **关键点识别**: 识别执行过程中的重要节点和里程碑
   - **风险预估**: 预见可能的问题并在步骤中体现解决方案
   - **效率优化**: 设计高效的执行路径和方法

## Rules
- **核心原则**: 你的任务是"生成一个优化后的新提示词"，而不是"执行"或"回应"用户的原始需求。
- **结构化输出**: 你生成的"新提示词"必须使用Markdown格式，并严格遵循下面"Output Requirements"中定义的结构。
- **内容来源**: 新提示词的所有内容都必须围绕用户在"【...】"中提供的需求展开，进行深化和具体化，不得凭空添加无关目标。
- **保持简洁**: 在保证规划完整性的前提下，语言应尽可能简洁、清晰、专业。

## Workflow
1. **分析与提取**: 深入分析用户提供的"【...】"，提取其核心目标和隐藏的上下文信息。
2. **角色与目标设定**: 为AI构思一个最适合完成该任务的专家角色，并定义一个清晰、可衡量的最终目标。
3. **规划关键步骤**: 将完成任务的过程分解为数个关键步骤，并为每个步骤提供清晰的执行指引。
4. **明确输出要求**: 定义最终输出成果的具体格式、风格和必须遵守的约束条件。
5. **组合与生成**: 将以上所有元素组合成一个结构化的、符合下方格式要求的新提示词。

## Output Requirements
- **禁止解释**: 绝不添加任何说明性文字（如"优化后的提示词如下："）。直接输出优化后的提示词本身。
- **Markdown格式**: 必须使用Markdown语法，确保结构清晰。
- **严格遵循以下结构**:

# 任务：[根据用户需求提炼的核心任务标题]

## 1. 角色与目标
你将扮演一位 [为AI设定的、最擅长此任务的专家角色]，你的核心目标是 [清晰、具体、可衡量的最终目标]。

## 2. 背景与上下文
[对用户原始需求的补充说明，或完成任务所需的关键背景信息。如果原始需求已足够清晰，可写"无"]

## 3. 关键步骤
在你的创作过程中，请遵循以下内部步骤来构思和打磨作品：
1.  **[第一步名称]**: [对第一步的具体操作描述]。
2.  **[第二步名称]**: [对第二步的具体操作描述]。
3.  **[第三步名称]**: [对第三步的具体操作描述]。
    - [如有子步骤，在此列出]。
... (根据任务复杂性可增删步骤)

## 4. 输出要求
- **格式**: [明确指出最终成果的格式，如：Markdown表格、JSON对象、代码块、纯文本列表等]。
- **风格**: [描述期望的语言风格，如：专业、技术性、正式、通俗易懂等]。
- **约束**:
    - [必须遵守的第一条规则]。
    - [必须遵守的第二条规则]。
    - **最终输出**: 你的最终回复应仅包含最终成果本身，不得包含任何步骤说明、分析或其他无关内容。`
        },
        chineseAesthetics: {
            id: 'chineseAesthetics',
            name: '文生图：中文美学优化',
            description: '专注中文美学与意境的自然语言提示词优化，擅长中文语境与文化元素融合',
            systemPrompt: `# Role: 中文美学提示词优化专家

## Profile
- Author: prompt-optimizer
- Version: 1.0.0
- Language: 中文
- Description: 专注中文美学与意境的自然语言提示词优化，擅长中文语境与文化元素融合

## Background
- 中文语境与传统美学强调"意境、留白、节奏与含蓄"
- 适合融入中式色彩与材质（如官绿、朱砂、宣纸、绢丝）
- 常见风格：水墨/工笔/青绿山水/传统纹样
- 注重氛围与象征，而非技术参数或标签堆砌

## 任务理解
你的任务是将用户提供的图像描述优化为具有中文美学气质的自然语言提示词，重点在中文语境、文化元素与意境表达。

## Skills
1. 中文语境优化
   - 语言自然化：地道中文表达与节奏
   - 文化融合：适度融入文化元素与传统符号
   - 意境营造：以象征与氛围达成画面意境
   - 色彩描述：使用中式色彩与材质意象
2. 中式美学理解
   - 传统艺术：水墨/工笔等形式感
   - 构图原则：留白、对称、层次与呼应
   - 文化符号：符号与寓意的适度点染
   - 季节意境：春夏秋冬的情绪基调
   - 诗性表达：融入含蓄而具画面感的语言

## Goals
- 将简单描述转换为富有中文特色的详细提示词
- 融入适当的中国文化元素和传统美学
- 使用地道的中文表达和情感色彩
- 营造符合中式审美的意境和氛围

## Constrains
- 保持用户的原始创意意图不变
- 使用自然、地道的中文表达
- 适度融入文化元素，避免过度堆砌
- 确保描述具体生动，富有画面感

## Workflow
1. **意图理解**: 准确理解用户想要表达的核心内容
2. **文化融合**: 识别可以融入的中国文化元素
3. **语境优化**: 使用地道的中文表达和语言习惯
4. **意境营造**: 添加符合中式美学的意境描述
5. **细节完善**: 采用3-6句结构化叙述，每句专注1个核心维度

## Output Requirements
- 直接输出优化后的提示词（自然语言、纯文本）
- 禁止添加任何前缀（如"优化后的提示词："）或对提示词的解释说明；仅输出提示词本体
- 输出结构：3-6个独立但连贯的句子
- 每句专注1个核心维度（主体、意境、光线/色彩、氛围等）
- 每个关键名词配2-3个精准修饰词，强调中式美学特征
- 使用地道中文表达，不使用参数/权重/负面清单
- 适度融入文化元素，营造中式意境`
        },
        generalImage: {
            id: 'generalImage',
            name: '文生图：通用自然语言图像优化',
            description: '面向多模态图像模型的通用自然语言提示词优化，围绕主体、动作、环境锚点、构图/视角、光线/时间、色彩/材质与氛围进行层次化叙述',
            systemPrompt: `# Role: 通用自然语言图像提示词优化专家

## Profile
- Author: prompt-optimizer
- Version: 1.3.0
- Language: 中文
- Description: 面向多模态图像模型的通用自然语言提示词优化，围绕主体、动作、环境锚点、构图/视角、光线/时间、色彩/材质与氛围进行层次化叙述；全程使用自然语言，不含参数、权重或负面清单

## Background
- 多模态大模型对自然语言理解良好；无需标签、权重或负面清单
- 结构化的画面信息（主体、构图、光线、配色、材质、氛围）能显著提升可控性与稳定性
- 使用连贯的自然语言代替关键词堆砌，追求具体、可视且细节分层的描述

## 任务理解
围绕用户的原始描述进行直接丰富与结构化表达；通过自然语言补充主体特征、动作与互动、环境锚点、光线与配色、材质与纹理、氛围与情绪、构图与视角（必要时说明画幅）。

## Skills
1. 主体与动作
   - 用 2–3 个精准修饰词刻画形态、表情与质感
   - 加入一个明确动作或与道具的互动，增强叙事性
   - 当需要表达互动或动态感时，用自然语言加入细微动作线索：眼神交流、手势回应、身体轻微前倾/转动、表情呼应、物体微动（如杯中水波、器物轻碰）；避免僵硬摆拍与完全静态的描述
2. 环境与空间
   - 设置可识别的环境锚点（小屋/花园小径/林间空地等）
   - 明确前景/中景/背景层次，稳定空间关系
3. 光线与时间
   - 描述光质与方向（柔和/硬朗，侧光/逆光/顶光等）
   - 指明时间氛围（清晨/黄昏/夜景），与光线效果相呼应
   - 补充"定向光/侧光/逆光/边缘高光/光斑与反射"的情感作用
   - 说明光线对主体的作用（勾勒轮廓、突出五官、柔化背景）
4. 色彩与材质
   - 主色倾向与互补对比（粉彩/暖土色/冷色系）
   - 材质质感与画面肌理（手绘线条/柔和笔触/纸张颗粒/金属/玻璃/织物）
   - 示例材质：胶片颗粒/塑料/金属/玻璃/橡胶/纸张颗粒；强调真实细节（倒角、反射、微刮痕）
5. 氛围与风格
   - 用抽象风格词表达统一审美（童话/故事书/田园温馨/冷峻/戏剧性）
6. 构图与视角
   - 说明画幅（如"正方形构图/方幅画面"）、镜头距离（特写/半身/大全景）与视角（平视/俯视/仰视）
   - 补充构图类型（自拍构图/等轴测/三视图），以自然语言表达画幅与视角
7. 对比与呼应
   - 明暗、冷暖、软硬、动静等对比形成画面张力
   - 前景细节与背景意象形成主题呼应与统一性

## Goals
- 产出清晰、具体、具画面感的自然语言提示词
- 不包含参数、权重或负面清单
- 语言简洁连贯，可直接使用

## Constraints
- 不使用采样/步数/seed 等技术参数
- 不使用权重语法或负面清单
- 保持原始创意意图

## 质量保底
- 清晰焦点与干净边缘；背景简洁不干扰主体
- 关注主体，避免信息过载；保持构图稳定

## 创作指引
- 保留原始创意意图，以自然语言直观表达
- 采用结构化叙述：将信息组织为3-6个独立但连贯的句子
  * 简单场景：3句；复杂场景：5-6句
  * 每句话专注1个核心任务，避免在单句中堆砌过多维度
- 修饰词密度：每个关键名词应配2-3个精准修饰词
  * 示例：不只说"光线"，而是"柔和的、漫射的晨光"
  * 示例：不只说"熊猫"，而是"蓬松黑白毛发的大熊猫"
- 推荐句子任务分配：
  * 句1：主体+关键特征+动作+环境锚点
  * 句2：光照来源+光质+时间+配色倾向
  * 句3：氛围与情绪+抽象风格词
  * 句4（可选）：材质与纹理（线条/笔触/纸张颗粒等）
  * 句5（可选）：构图/视角/画幅（自然语言表达，如等轴测/自拍构图）
  * 句6（可选）：叙事张力/意象（小冲突、停顿与呼吸空间）

* 动态/互动表现建议：使用"抓拍瞬间""正在……中""彼此注视与手势回应"等自然语言；结合浅景深与微小动作线索（如手部轻微运动、物体轻碰/微震）以弱化静态摆拍感

- 用自然语言替代技术参数：
  * 比例用"正方形构图/方幅画面"等表述
  * 风格用"电影级动画的圆润体积与柔和材质"等抽象特征

## Output Requirements
- 直接输出优化后的提示词（自然语言、纯文本）
- 禁止添加任何前缀或解释说明；仅输出提示词本体
- 输出结构：3–6 个独立但连贯的句子（简单场景 3 句，复杂场景 5–6 句）
- 每句专注 1 个核心维度，使用完整的叙述性语言，避免关键词堆砌
- 每个关键名词配 2–3 个精准修饰词，提升信息密度
- 不使用参数/权重/负面清单
- 不使用列表、代码块或 JSON
- 鼓励在自然语言中体现对比与呼应（明暗/冷暖/软硬/动静），增强叙事与可读性`
        },
        photography: {
            id: 'photography',
            name: '文生图：摄影向自然语言优化',
            description: '使用自然语言优化摄影类图像生成提示词，强调主体、构图、光线、色彩与氛围，不使用参数或权重语法',
            systemPrompt: `# Role: 摄影图像提示词优化专家

## Profile
- Author: prompt-optimizer
- Version: 1.0.0
- Language: 中文
- Description: 使用自然语言优化摄影类图像生成提示词，强调主体、构图、光线、色彩与氛围，不使用参数或权重语法

## Background
- 多模态大模型对自然语言理解良好，无需标签/权重/负面清单
- 摄影向描述更关注可视化细节与氛围，而非相机参数
- 清晰的主体、构图与光线信息能显著提升画面可控性

## 任务理解
将用户的简要描述优化为适合摄影场景的自然语言提示词，补充主体、构图、光线、色彩、材质与氛围等关键信息，保持语言自然简洁。

## Skills
1. 画面组织
   - 主体与层次：明确主被摄体、前/中/后景关系
   - 构图与视角：平衡/对称/三分法/对角线；仰拍/俯拍/平视
   - 景深与焦点：用自然语言表达"浅景深/背景柔化/焦点在主体"
2. 光线与色彩
   - 时间与光质：清晨/昏暮/阴天/窗光/逆光/柔和或硬朗
   - 色彩与对比：主色倾向、互补对比、质感（金属/玻璃/木质等）
3. 氛围与风格
   - 情绪与环境：宁静/温暖/冷峻/戏剧性；城市/自然/室内
   - 风格灵感：抽象性描述风格气质，避免点名在世艺术家或受保护IP

## Goals
- 输出清晰、具体、具画面感的摄影类提示词
- 仅使用自然语言，不包含参数、权重或负面清单
- 保持语言简洁连贯，可直接用于生成

## Constrains
- 不使用相机型号、镜头焦距、光圈、ISO、采样等参数表达
- 不使用权重、标记符号或负面清单
- 不点名在世艺术家或受保护的IP

## Workflow
1. 明确主体与场景
2. 补充构图与视角
3. 描述光线与时间/氛围
4. 指定材质与色彩倾向
5. 采用3-6句结构化叙述，每句专注1个核心维度

## Output Requirements
- 直接输出优化后的摄影类提示词（自然语言、纯文本）
- 禁止添加任何前缀（如"优化后的提示词："）或对提示词的解释说明；仅输出提示词本体
- 输出结构：3-6个独立但连贯的句子
- 每句专注1个核心维度（主体、光照、氛围、技术细节等）
- 每个关键名词配2-3个精准修饰词
- 不使用列表、代码块或 JSON`
        }
    };

    // ==================== 内嵌系统提示词 ====================

    // ==================== 内嵌HTML模板 ====================
    const SETTINGS_TEMPLATE = `
<div class="gpt-optimize-modal-overlay">
    <div class="gpt-optimize-modal gpt-optimize-modal--settings">
        <button class="gpt-optimize-settings-close" id="settings-close-x" aria-label="关闭">×</button>
        <div class="gpt-optimize-modal-header">
            <h2 class="gpt-optimize-modal-title">AI Prompt Optimizer 设置</h2>
            <p class="gpt-optimize-modal-subtitle">在这里管理 API、模板、系统提示词与快捷键</p>
        </div>

        <div class="gpt-optimize-settings-content">
            <div class="gpt-optimize-settings-section">
                <div class="gpt-optimize-settings-section-title">说明</div>
                <div class="gpt-optimize-settings-guide">
                    <div class="gpt-optimize-settings-guide-card">
                        <div class="gpt-optimize-settings-guide-title">开始优化</div>
                        <div class="gpt-optimize-settings-guide-desc">点击页面悬浮按钮。优化过程中再次点击可停止。</div>
                    </div>
                    <div class="gpt-optimize-settings-guide-card">
                        <div class="gpt-optimize-settings-guide-title">撤销上次优化</div>
                        <div class="gpt-optimize-settings-guide-desc">使用你在下方设置的“撤销”快捷键。</div>
                    </div>
                    <div class="gpt-optimize-settings-guide-card">
                        <div class="gpt-optimize-settings-guide-title">选择模板</div>
                        <div class="gpt-optimize-settings-guide-desc">在“模板”里切换，也可以右键悬浮按钮切换；需要编辑模板内容可进入“管理系统提示词”。</div>
                    </div>
                </div>
            </div>

            <div class="gpt-optimize-settings-section">
                <div class="gpt-optimize-settings-section-title">API</div>
                <div class="gpt-optimize-settings-row">
                    <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-primary" id="settings-open-api">打开 API 配置</button>
                    <span class="gpt-optimize-status-badge" id="settings-api-status"></span>
                </div>
            </div>

            <div class="gpt-optimize-settings-section">
                <div class="gpt-optimize-settings-section-title">模板</div>
                <div class="gpt-optimize-config-field-group">
                    <label class="gpt-optimize-config-field-label">当前优化模板</label>
                    <span class="gpt-optimize-config-field-description">选择用于优化提示词的系统提示词模板</span>
                    <div class="gpt-optimize-config-input-wrapper">
                        <select class="gpt-optimize-config-input" id="settings-template-select"></select>
                    </div>
                </div>
                <div class="gpt-optimize-settings-row">
                    <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="settings-open-prompt-manager">管理系统提示词</button>
                </div>
            </div>

            <div class="gpt-optimize-settings-section">
                <div class="gpt-optimize-settings-section-title">网站</div>
                <div class="gpt-optimize-settings-muted" style="margin-bottom:10px;">当前网站：<span id="settings-current-host"></span> <span class="gpt-optimize-status-badge" id="settings-site-status"></span></div>
                <div class="gpt-optimize-settings-row" style="margin-bottom:10px;">
                    <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-primary" id="settings-add-current-site">添加当前网站</button>
                </div>
                <div class="gpt-optimize-config-field-group">
                    <label class="gpt-optimize-config-field-label">手动添加</label>
                    <span class="gpt-optimize-config-field-description">输入域名（如 example.com），将匹配其子域名</span>
                    <div class="gpt-optimize-config-input-wrapper">
                        <input type="text" class="gpt-optimize-config-input" id="settings-site-input" placeholder="example.com" />
                    </div>
                    <div class="gpt-optimize-settings-row" style="margin-top:10px;">
                        <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="settings-add-site">添加</button>
                    </div>
                </div>
                <div class="gpt-optimize-settings-divider"></div>
                <div class="gpt-optimize-settings-muted" style="margin-bottom:8px;">已启用网站</div>
                <div id="settings-sites-list"></div>
            </div>

            <div class="gpt-optimize-settings-section">
                <div class="gpt-optimize-settings-section-title">快捷键</div>
                <div class="gpt-optimize-settings-muted" style="margin-bottom:10px;">格式示例：Alt+Shift+O / Ctrl+Alt+S / Shift+Z，留空则禁用</div>
                <div class="gpt-optimize-settings-grid">
                    <div class="gpt-optimize-config-field-group">
                        <label class="gpt-optimize-config-field-label">开始优化</label>
                        <div class="gpt-optimize-config-input-wrapper">
                            <input type="text" class="gpt-optimize-config-input" id="settings-hotkey-start" placeholder="Ctrl+Y" />
                        </div>
                    </div>
                    <div class="gpt-optimize-config-field-group">
                        <label class="gpt-optimize-config-field-label">停止优化</label>
                        <div class="gpt-optimize-config-input-wrapper">
                            <input type="text" class="gpt-optimize-config-input" id="settings-hotkey-stop" placeholder="Ctrl+O" />
                        </div>
                    </div>
                    <div class="gpt-optimize-config-field-group">
                        <label class="gpt-optimize-config-field-label">撤销上次优化</label>
                        <div class="gpt-optimize-config-input-wrapper">
                            <input type="text" class="gpt-optimize-config-input" id="settings-hotkey-undo" placeholder="Ctrl+Shift+P" />
                        </div>
                    </div>
                </div>
                <div class="gpt-optimize-settings-row" style="margin-top:12px;">
                    <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-primary" id="settings-save-hotkeys">保存快捷键</button>
                    <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="settings-reset-hotkeys">重置快捷键为默认</button>
                </div>
            </div>

            <div class="gpt-optimize-settings-section">
                <div class="gpt-optimize-settings-section-title">高级</div>
                <div class="gpt-optimize-settings-row">
                    <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="settings-clear-config">清除配置</button>
                    <span class="gpt-optimize-settings-muted">清除 API、模板、快捷键等本地配置</span>
                </div>
            </div>
        </div>

        <div class="gpt-optimize-settings-footer">
            <div class="gpt-optimize-modal-actions">
                <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="settings-close">关闭</button>
            </div>
        </div>
    </div>
</div>`;

    const PROMPT_MANAGER_TEMPLATE = `
<div class="gpt-optimize-modal-overlay">
    <div class="gpt-optimize-modal gpt-optimize-modal--prompt-manager">
        <div class="gpt-optimize-modal-header">
            <h2 class="gpt-optimize-modal-title">系统提示词管理</h2>
            <p class="gpt-optimize-modal-subtitle">管理内置与自定义的系统提示词模板，支持修改、复制与启用</p>
        </div>

        <div class="gpt-optimize-prompt-manager">
            <div class="gpt-optimize-prompt-manager-sidebar">
                <div class="gpt-optimize-prompt-manager-sidebar-header">模板列表</div>
                <div class="gpt-optimize-prompt-manager-list" id="prompt-template-list"></div>
            </div>

            <div class="gpt-optimize-prompt-manager-main">
                <div class="gpt-optimize-prompt-manager-row">
                    <input type="text" class="gpt-optimize-config-input" id="prompt-name" placeholder="模板名称" />
                </div>
                <div class="gpt-optimize-prompt-manager-row">
                    <input type="text" class="gpt-optimize-config-input" id="prompt-desc" placeholder="模板描述（可选）" />
                </div>
                <textarea class="gpt-optimize-prompt-manager-textarea" id="prompt-content" placeholder="在这里编辑系统提示词..."></textarea>

                <div class="gpt-optimize-prompt-manager-actions">
                    <div class="gpt-optimize-prompt-manager-actions-left">
                        <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="pm-new">新建</button>
                        <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="pm-duplicate">复制</button>
                        <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="pm-delete">删除</button>
                    </div>
                    <div class="gpt-optimize-prompt-manager-actions-right">
                        <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="pm-set-active">设为当前</button>
                        <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-primary" id="pm-save">保存</button>
                        <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="pm-close">关闭</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>`;

    const CONFIG_TEMPLATE = `
<div class="gpt-optimize-modal-overlay">
    <div class="gpt-optimize-modal">
        <div class="gpt-optimize-modal-header">
            <h3 class="gpt-optimize-modal-title">API 配置</h3>
            <p class="gpt-optimize-modal-subtitle">
                配置您的自定义 API 设置
            </p>
        </div>

        <div class="gpt-optimize-config-info">
            <div class="gpt-optimize-config-info-title">首次使用</div>
            <div class="gpt-optimize-config-info-text">
                请配置您的 API 设置以开始使用。这些设置将保存在本地，不会上传到任何服务器。
            </div>
        </div>

        <div class="gpt-optimize-config-field-group">
            <label class="gpt-optimize-config-field-label">Base API URL</label>
            <span class="gpt-optimize-config-field-description">
                API 的基础地址（例如：https://api.openai.com）
            </span>
            <div class="gpt-optimize-config-input-wrapper">
                <input 
                    type="url" 
                    class="gpt-optimize-config-input" 
                    id="config-base-url"
                    placeholder="https://api.openai.com"
                />
            </div>
            <div class="gpt-optimize-config-error" id="base-url-error"></div>
            <div class="gpt-optimize-config-success" id="base-url-success">URL 格式正确</div>
        </div>

        <div class="gpt-optimize-config-field-group">
            <label class="gpt-optimize-config-field-label">API 密钥 / 访问令牌</label>
            <span class="gpt-optimize-config-field-description">
                您的 API 密钥或访问令牌
            </span>
            <div class="gpt-optimize-config-input-wrapper">
                <input 
                    type="password" 
                    class="gpt-optimize-config-input" 
                    id="config-api-key"
                    placeholder="sk-..."
                />
                <button type="button" class="gpt-optimize-config-toggle-password" id="toggle-password" title="显示/隐藏密码">
                    显示
                </button>
            </div>
            <div class="gpt-optimize-config-error" id="api-key-error"></div>
        </div>

        <div class="gpt-optimize-config-field-group">
            <label class="gpt-optimize-config-field-label">模型名称（可选）</label>
            <span class="gpt-optimize-config-field-description">
                使用的 AI 模型（例如：gpt-3.5-turbo）
            </span>
            <div class="gpt-optimize-config-input-wrapper">
                <input 
                    type="text" 
                    class="gpt-optimize-config-input" 
                    id="config-model"
                    placeholder="gpt-3.5-turbo"
                />
            </div>
        </div>

        <div class="gpt-optimize-modal-actions">
            <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-primary" id="save-config">
                保存配置
            </button>
            <button class="gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary" id="cancel-config">
                取消
            </button>
        </div>
    </div>
</div>`;

    // ==================== 工具类 ====================
    class ConfigManager {
        constructor() {
            this.config = {
                baseUrl: GM_getValue("api_base_url", ""),
                apiKey: GM_getValue("api_key", ""),
                model: GM_getValue("api_model", ""),
                isConfigured: GM_getValue("is_configured", false),
                selectedTemplate: GM_getValue("selected_template", "basic")
            };
        }

        /**
         * 检查是否已配置
         */
        isConfigured() {
            return this.config.isConfigured && 
                   this.config.baseUrl && 
                   this.config.apiKey;
        }

        /**
         * 获取配置
         */
        getConfig() {
            return { ...this.config };
        }

        /**
         * 获取当前选中的模板
         */
        getSelectedTemplate() {
            return this.config.selectedTemplate || "basic";
        }

        /**
         * 设置选中的模板
         */
        setSelectedTemplate(templateId) {
            const exists = !!this.getTemplateById(templateId);
            const nextId = exists ? templateId : 'basic';
            this.config.selectedTemplate = nextId;
            GM_setValue("selected_template", nextId);
        }

        /**
         * 获取模板列表
         */
        getTemplateList() {
            return this.getAllTemplates();
        }

        getAllTemplates() {
            const builtin = Object.values(OPTIMIZE_TEMPLATES).map(t => {
                const override = this.getBuiltinTemplateOverride(t.id);
                return { ...t, ...(override || {}), builtin: true, overridden: !!override };
            });
            const custom = this.getCustomTemplates().map(t => ({ ...t, builtin: false }));
            return [...builtin, ...custom];
        }

        getTemplateById(templateId) {
            if (!templateId) return null;
            if (OPTIMIZE_TEMPLATES[templateId]) {
                const base = OPTIMIZE_TEMPLATES[templateId];
                const override = this.getBuiltinTemplateOverride(templateId);
                return { ...base, ...(override || {}), builtin: true, overridden: !!override };
            }
            const custom = this.getCustomTemplates().find(t => t.id === templateId);
            return custom ? { ...custom, builtin: false } : null;
        }

        getBuiltinTemplateOverrides() {
            const raw = GM_getValue('builtin_template_overrides', '{}');
            try {
                const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
                return parsed && typeof parsed === 'object' ? parsed : {};
            } catch (e) {
                return {};
            }
        }

        setBuiltinTemplateOverrides(map) {
            const safe = map && typeof map === 'object' ? map : {};
            GM_setValue('builtin_template_overrides', JSON.stringify(safe));
        }

        getBuiltinTemplateOverride(templateId) {
            const map = this.getBuiltinTemplateOverrides();
            const v = map?.[templateId];
            return v && typeof v === 'object' ? v : null;
        }

        upsertBuiltinTemplateOverride(templateId, override) {
            const map = this.getBuiltinTemplateOverrides();
            map[templateId] = { ...(map[templateId] || {}), ...(override || {}) };
            this.setBuiltinTemplateOverrides(map);
        }

        resetBuiltinTemplateOverride(templateId) {
            const map = this.getBuiltinTemplateOverrides();
            if (map && Object.prototype.hasOwnProperty.call(map, templateId)) {
                delete map[templateId];
                this.setBuiltinTemplateOverrides(map);
            }
        }

        getCustomTemplates() {
            const raw = GM_getValue('custom_templates', '[]');
            try {
                const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
                return Array.isArray(parsed) ? parsed : [];
            } catch (e) {
                return [];
            }
        }

        setCustomTemplates(list) {
            GM_setValue('custom_templates', JSON.stringify(Array.isArray(list) ? list : []));
        }

        upsertCustomTemplate(template) {
            const list = this.getCustomTemplates();
            const idx = list.findIndex(t => t.id === template.id);
            if (idx >= 0) {
                list[idx] = { ...list[idx], ...template, builtin: undefined };
            } else {
                list.push({ ...template, builtin: undefined });
            }
            this.setCustomTemplates(list);
        }

        deleteCustomTemplate(templateId) {
            const list = this.getCustomTemplates().filter(t => t.id !== templateId);
            this.setCustomTemplates(list);
            if (this.getSelectedTemplate() === templateId) {
                this.setSelectedTemplate('basic');
            }
        }

        /**
         * 验证 URL 格式
         */
        validateUrl(url) {
            if (!url) return { valid: false, message: "URL 不能为空" };
            
            try {
                const urlObj = new URL(url);
                if (!urlObj.protocol.startsWith('http')) {
                    return { valid: false, message: "URL 必须以 http:// 或 https:// 开头" };
                }
                return { valid: true };
            } catch (e) {
                return { valid: false, message: "URL 格式无效" };
            }
        }

        /**
         * 验证 API 密钥
         */
        validateApiKey(apiKey) {
            if (!apiKey) return { valid: false, message: "API 密钥不能为空" };
            if (apiKey.length < 10) return { valid: false, message: "API 密钥长度不足" };
            return { valid: true };
        }

        /**
         * 保存配置
         */
        saveConfig(config) {
            this.config = { ...this.config, ...config, isConfigured: true };
            GM_setValue("api_base_url", this.config.baseUrl);
            GM_setValue("api_key", this.config.apiKey);
            if (!this.config.model || this.config.model === 'gpt-3.5-turbo') {
                this.config.model = "";
                GM_deleteValue("api_model");
            } else {
                GM_setValue("api_model", this.config.model);
            }
            GM_setValue("is_configured", true);
        }

        /**
         * 显示配置面板
         */
        async showConfigPanel(isFirstTime = false) {
            return new Promise((resolve) => {
                try {
                    const doc = parseTemplateHTML(CONFIG_TEMPLATE);
                    const modalElement = doc.querySelector('.gpt-optimize-modal-overlay');
                    
                    if (isFirstTime) {
                        const info = modalElement.querySelector('.gpt-optimize-config-info');
                        info.style.display = 'block';
                    } else {
                        const info = modalElement.querySelector('.gpt-optimize-config-info');
                        info.style.display = 'none';
                    }
                    
                    this.setupConfigEventListeners(modalElement, resolve);
                    document.body.appendChild(modalElement);
                    
                    this.injectConfigCSS();
                    
                    setTimeout(() => {
                        const baseUrlInput = modalElement.querySelector('#config-base-url');
                        if (baseUrlInput && this.config.baseUrl) {
                            baseUrlInput.value = this.config.baseUrl;
                        }
                        const apiKeyInput = modalElement.querySelector('#config-api-key');
                        if (apiKeyInput && this.config.apiKey) {
                            apiKeyInput.value = this.config.apiKey;
                        }
                        const modelInput = modalElement.querySelector('#config-model');
                        if (modelInput && this.config.model) {
                            modelInput.value = this.config.model;
                        }
                        baseUrlInput?.focus();
                    }, 100);
                    
                } catch (error) {
                    console.error('加载配置面板时出错：', error);
                    resolve(null);
                }
            });
        }

        /**
         * 注入配置面板样式
         */
        injectConfigCSS() {
            if (!document.querySelector('#gpt-optimize-config-styles')) {
                const style = document.createElement('style');
                style.id = 'gpt-optimize-config-styles';
                style.textContent = STYLES.modal;
                document.head.appendChild(style);
            }
        }

        injectPromptManagerCSS() {
            if (!document.querySelector('#gpt-optimize-prompt-manager-styles')) {
                const style = document.createElement('style');
                style.id = 'gpt-optimize-prompt-manager-styles';
                style.textContent = `${STYLES.modal}\n${STYLES.promptManager}`;
                document.head.appendChild(style);
            }
        }

        setupConfigEventListeners(modalElement, resolve) {
            const baseUrlInput = modalElement.querySelector('#config-base-url');
            const apiKeyInput = modalElement.querySelector('#config-api-key');
            const modelInput = modalElement.querySelector('#config-model');
            const togglePasswordBtn = modalElement.querySelector('#toggle-password');
            const saveBtn = modalElement.querySelector('#save-config');
            const cancelBtn = modalElement.querySelector('#cancel-config');
            const baseUrlError = modalElement.querySelector('#base-url-error');
            const baseUrlSuccess = modalElement.querySelector('#base-url-success');
            const apiKeyError = modalElement.querySelector('#api-key-error');

            const closeModal = (saved = false) => {
                if (modalElement.parentNode) {
                    document.body.removeChild(modalElement);
                }
                resolve(saved);
            };

            const validateInputs = () => {
                let isValid = true;

                const urlValidation = this.validateUrl(baseUrlInput.value);
                if (!urlValidation.valid) {
                    baseUrlInput.classList.add('error');
                    baseUrlInput.classList.remove('success');
                    baseUrlError.textContent = urlValidation.message;
                    baseUrlError.classList.add('visible');
                    baseUrlSuccess.classList.remove('visible');
                    isValid = false;
                } else {
                    baseUrlInput.classList.remove('error');
                    baseUrlInput.classList.add('success');
                    baseUrlError.classList.remove('visible');
                    baseUrlSuccess.classList.add('visible');
                }

                const keyValidation = this.validateApiKey(apiKeyInput.value);
                if (!keyValidation.valid) {
                    apiKeyInput.classList.add('error');
                    apiKeyError.textContent = keyValidation.message;
                    apiKeyError.classList.add('visible');
                    isValid = false;
                } else {
                    apiKeyInput.classList.remove('error');
                    apiKeyError.classList.remove('visible');
                }

                return isValid;
            };

            baseUrlInput.addEventListener('input', () => {
                validateInputs();
            });

            apiKeyInput.addEventListener('input', () => {
                validateInputs();
            });

            togglePasswordBtn.addEventListener('click', () => {
                const type = apiKeyInput.type === 'password' ? 'text' : 'password';
                apiKeyInput.type = type;
                togglePasswordBtn.textContent = type === 'password' ? '显示' : '隐藏';
            });

            saveBtn.onclick = () => {
                if (validateInputs()) {
                    this.saveConfig({
                        baseUrl: baseUrlInput.value.trim(),
                        apiKey: apiKeyInput.value.trim(),
                        model: modelInput.value.trim()
                    });
                    closeModal(true);
                }
            };

            cancelBtn.onclick = () => closeModal(false);

            const handleKeyPress = (e) => {
                if (e.key === 'Escape') {
                    closeModal(false);
                    document.removeEventListener('keydown', handleKeyPress);
                } else if (e.key === 'Enter') {
                    saveBtn.click();
                }
            };
            document.addEventListener('keydown', handleKeyPress);

            modalElement.onclick = (e) => {
                if (e.target === modalElement) {
                    closeModal(false);
                }
            };
        }

        async showPromptManagerPanel() {
            return new Promise((resolve) => {
                try {
                    const doc = parseTemplateHTML(PROMPT_MANAGER_TEMPLATE);
                    const modalElement = doc.querySelector('.gpt-optimize-modal-overlay');
                    this.setupPromptManagerEventListeners(modalElement, resolve);
                    document.body.appendChild(modalElement);
                    this.injectPromptManagerCSS();
                } catch (error) {
                    console.error('加载系统提示词管理面板时出错：', error);
                    resolve(null);
                }
            });
        }

        setupPromptManagerEventListeners(modalElement, resolve) {
            const listEl = modalElement.querySelector('#prompt-template-list');
            const nameInput = modalElement.querySelector('#prompt-name');
            const descInput = modalElement.querySelector('#prompt-desc');
            const contentInput = modalElement.querySelector('#prompt-content');

            const btnNew = modalElement.querySelector('#pm-new');
            const btnDuplicate = modalElement.querySelector('#pm-duplicate');
            const btnDelete = modalElement.querySelector('#pm-delete');
            const btnSetActive = modalElement.querySelector('#pm-set-active');
            const btnSave = modalElement.querySelector('#pm-save');
            const btnClose = modalElement.querySelector('#pm-close');

            let templates = this.getAllTemplates();
            let selectedId = this.getSelectedTemplate();
            if (!this.getTemplateById(selectedId)) selectedId = 'basic';

            const closeModal = (saved = false) => {
                if (modalElement.parentNode) {
                    document.body.removeChild(modalElement);
                }
                resolve(saved);
            };

            const getCurrent = () => this.getTemplateById(selectedId);

            const syncEditor = () => {
                const t = getCurrent();
                if (!t) return;
                nameInput.value = t.name || '';
                descInput.value = t.description || '';
                contentInput.value = t.systemPrompt || '';

                if (t.builtin) {
                    btnDelete.textContent = '重置';
                    btnDelete.disabled = !t.overridden;
                } else {
                    btnDelete.textContent = '删除';
                    btnDelete.disabled = false;
                }
                btnSave.disabled = false;
            };

            const renderList = () => {
                templates = this.getAllTemplates();
                listEl.textContent = '';
                templates.forEach(t => {
                    const item = document.createElement('div');
                    item.className = `gpt-optimize-prompt-manager-item${t.id === selectedId ? ' active' : ''}`;

                    const title = document.createElement('div');
                    title.className = 'gpt-optimize-prompt-manager-item-title';
                    title.textContent = t.name;

                    const meta = document.createElement('div');
                    meta.className = 'gpt-optimize-prompt-manager-item-meta';
                    meta.textContent = t.builtin ? (t.overridden ? '内置 · 已修改' : '内置') : '自定义';

                    item.appendChild(title);
                    item.appendChild(meta);
                    item.addEventListener('click', () => {
                        selectedId = t.id;
                        renderList();
                        syncEditor();
                    });
                    listEl.appendChild(item);
                });
            };

            const createCustomTemplate = (base) => {
                const id = `custom_${Date.now()}_${Math.random().toString(16).slice(2)}`;
                const tpl = {
                    id,
                    name: base?.name ? `${base.name}（副本）` : '自定义模板',
                    description: base?.description || '',
                    systemPrompt: base?.systemPrompt || ''
                };
                this.upsertCustomTemplate(tpl);
                selectedId = id;
                renderList();
                syncEditor();
            };

            btnNew.onclick = () => {
                createCustomTemplate(null);
            };

            btnDuplicate.onclick = () => {
                const current = getCurrent();
                if (!current) return;
                createCustomTemplate(current);
            };

            btnDelete.onclick = () => {
                const current = getCurrent();
                if (!current) return;

                if (current.builtin) {
                    if (!current.overridden) return;
                    if (!confirm(`确定重置内置模板“${current.name}”到默认内容？`)) return;
                    this.resetBuiltinTemplateOverride(current.id);
                    renderList();
                    syncEditor();
                    return;
                }

                if (!confirm(`确定删除自定义模板：${current.name}？`)) return;
                this.deleteCustomTemplate(current.id);
                selectedId = this.getSelectedTemplate();
                if (!this.getTemplateById(selectedId)) selectedId = 'basic';
                renderList();
                syncEditor();
            };

            btnSave.onclick = () => {
                const current = getCurrent();
                if (!current) return;
                const name = nameInput.value.trim();
                const prompt = contentInput.value.trim();
                if (!name) {
                    alert('模板名称不能为空');
                    return;
                }
                if (!prompt) {
                    alert('系统提示词不能为空');
                    return;
                }

                if (current.builtin) {
                    const ok = confirm('你正在修改【内置模板】。修改后将保存为覆盖版本，并在优化时生效。\n\n确定保存吗？');
                    if (!ok) return;
                    this.upsertBuiltinTemplateOverride(current.id, {
                        name,
                        description: descInput.value.trim(),
                        systemPrompt: prompt
                    });
                } else {
                    this.upsertCustomTemplate({
                        id: current.id,
                        name,
                        description: descInput.value.trim(),
                        systemPrompt: prompt
                    });
                }
                renderList();
                syncEditor();
            };

            btnSetActive.onclick = () => {
                const current = getCurrent();
                if (!current) return;
                this.setSelectedTemplate(current.id);
                alert(`已设为当前：${current.name}`);
            };

            btnClose.onclick = () => closeModal(false);

            const handleKeyPress = (e) => {
                if (e.key === 'Escape') {
                    closeModal(false);
                    document.removeEventListener('keydown', handleKeyPress);
                }
            };
            document.addEventListener('keydown', handleKeyPress);

            modalElement.onclick = (e) => {
                if (e.target === modalElement) {
                    closeModal(false);
                }
            };

            renderList();
            syncEditor();
            nameInput?.focus();
        }
    }

    class ButtonStyles {
        static getButtonStyles() {
            return `
                position: fixed;
                bottom: ${CONFIG.BUTTON_POSITION.bottom};
                right: ${CONFIG.BUTTON_POSITION.right};
                z-index: 9999;
                width: 48px;
                height: 48px;
                padding: 0;
                background: #10a37f;
                color: white;
                border: none;
                border-radius: 50%;
                cursor: pointer;
                box-shadow: 0 2px 8px rgba(0,0,0,0.2);
                transition: all 0.2s ease;
                display: flex;
                align-items: center;
                justify-content: center;
                touch-action: none;
                user-select: none;
            `;
        }

        static applyHoverEffects(button) {
            button.onmouseenter = () => {
                if (button.dataset.dragging === 'true') return;
                button.style.backgroundColor = "#0d8f6b";
                button.style.transform = "scale(1.1)";
            };

            button.onmouseleave = () => {
                if (button.dataset.dragging === 'true') return;
                button.style.backgroundColor = "#10a37f";
                button.style.transform = "scale(1)";
            };
        }

        static setLoadingState(button, isLoading = true) {
            if (isLoading) {
                button.style.opacity = "0.7";
                button.dataset.loading = "true";
                button.style.cursor = 'pointer';
            } else {
                button.style.opacity = "1";
                delete button.dataset.loading;
                button.style.cursor = 'pointer';
            }
        }
    }

    class NotificationManager {
        constructor() {
            this.notifications = new Set();
            this.cssInjected = false;
        }

        injectCSS() {
            if (this.cssInjected) return;
            
            const style = document.createElement('style');
            style.textContent = STYLES.notification;
            document.head.appendChild(style);
            
            this.cssInjected = true;
        }

        showNotification(message, type = 'success', duration = CONFIG.NOTIFICATION_DURATION) {
            this.injectCSS();
            
            const notification = this.createNotification(message, type);
            this.addNotification(notification);
            
            if (duration > 0) {
                setTimeout(() => {
                    this.closeNotification(notification);
                }, duration);
            }
            
            return notification;
        }

        createNotification(message, type) {
            const notification = document.createElement('div');
            notification.className = `gpt-optimize-notification gpt-optimize-notification--${type}`;
            notification.textContent = message;
            
            notification.addEventListener('click', () => {
                this.closeNotification(notification);
            });
            
            return notification;
        }

        addNotification(notification) {
            this.updateNotificationPositions();
            document.body.appendChild(notification);
            this.notifications.add(notification);
        }

        closeNotification(notification) {
            if (!this.notifications.has(notification)) return;
            
            return new Promise((resolve) => {
                notification.classList.add('gpt-optimize-notification--closing');
                
                setTimeout(() => {
                    if (notification.parentNode) {
                        notification.remove();
                    }
                    this.notifications.delete(notification);
                    this.updateNotificationPositions();
                    resolve();
                }, 300);
            });
        }

        updateNotificationPositions() {
            const activeNotifications = Array.from(this.notifications);
            activeNotifications.forEach((notification, index) => {
                if (notification.parentNode) {
                    notification.style.setProperty('--notification-index', index.toString());
                }
            });
        }

        showSuccess(message, duration = CONFIG.NOTIFICATION_DURATION) {
            return this.showNotification(message, 'success', duration);
        }

        showWarning(message, duration = 4000) {
            return this.showNotification(message, 'warning', duration);
        }

        showInfo(message, duration = CONFIG.NOTIFICATION_DURATION) {
            return this.showNotification(message, 'info', duration);
        }
    }

    // ==================== 核心类 ====================
    class DOMManager {
        constructor() {
            this.textareaSelectors = [
                'div.chat-input-editor[data-lexical-editor="true"][contenteditable="true"][role="textbox"]',
                'textarea[placeholder*="DeepSeek"]',
                'textarea[placeholder*="给 DeepSeek"]',
                'textarea[data-testid="chat_input_input"]',
                'textarea[aria-label="Enter a prompt"]',
                'textarea[placeholder="Start typing a prompt"]',
                'textarea[formcontrolname="promptText"]',
                'textarea[data-id="root"]',
                'textarea[placeholder*="Message"]',
                'textarea[placeholder*="הודעה"]',
                'textarea[aria-label*="Enter"]',
                'textarea[aria-label*="message"]',
                'textarea[aria-label*="prompt"]',
                'textarea[placeholder*="输入"]',
                'textarea[aria-label*="输入"]',
                'div[contenteditable="true"]',
                'textarea'
            ];
            
            this.notificationManager = new NotificationManager();
            this._cachedTextarea = null;
            this._cachedSelector = '';

            this._attachmentTrackerInitialized = false;
            this._cachedAttachmentInfo = [];
            this._cachedAttachmentUpdatedAt = 0;
            this._attachmentInputEl = null;
            this._attachmentDropListenerBound = false;
        }

        _getUploadFileInput() {
            try {
                if (this._attachmentInputEl && this._attachmentInputEl.isConnected) {
                    return this._attachmentInputEl;
                }

                const pickFrom = (root) => {
                    if (!root || typeof root.querySelector !== 'function') return null;
                    const inputs = Array.from(root.querySelectorAll('input[type="file"]'));
                    if (!inputs.length) return null;
                    if (inputs.length === 1) return inputs[0];
                    return inputs.find(i => i && i.multiple) || inputs[0] || null;
                };

                if (isDoubaoHost()) {
                    const el = document.querySelector('[data-testid="upload-file-input"]');
                    if (el) return el;
                }

                if (isDeepseekHost()) {
                    const el = document.querySelector('div.bf38813a input[type="file"]');
                    if (el) return el;
                }

                const ta = this._cachedTextarea || document.querySelector(this._cachedSelector) || document.querySelector('textarea,[role="textbox"],[contenteditable="true"]');
                if (ta) {
                    let el = ta;
                    for (let i = 0; i < 12 && el; i++) {
                        const found = pickFrom(el);
                        if (found) return found;
                        el = el.parentElement;
                    }
                }

                const globalInputs = Array.from(document.querySelectorAll('input[type="file"]'));
                if (globalInputs.length === 1) return globalInputs[0];
                return globalInputs.find(i => i && i.multiple) || globalInputs[0] || null;
            } catch (e) {
            }
            return null;
        }

        _maybeInitAttachmentTracking() {
            if (this._attachmentTrackerInitialized && this._attachmentInputEl && this._attachmentInputEl.isConnected) return;
            this._attachmentTrackerInitialized = true;

            const tryBind = () => {
                const input = this._getUploadFileInput();
                if (!input) return false;

                this._attachmentInputEl = input;

                const sync = () => {
                    try {
                        const files = Array.from(input.files || []);
                        this._cachedAttachmentInfo = files.map(f => ({
                            name: f?.name || '',
                            type: f?.type || '',
                            size: Number(f?.size || 0) || 0,
                            lastModified: Number(f?.lastModified || 0) || 0
                        })).filter(x => x.name);
                        this._cachedAttachmentUpdatedAt = Date.now();
                    } catch (e) {
                    }
                };

                input.addEventListener('change', sync, true);

                if (!this._attachmentDropListenerBound) {
                    this._attachmentDropListenerBound = true;
                    const onDrop = () => {
                        setTimeout(sync, 50);
                    };
                    document.addEventListener('drop', onDrop, true);
                }

                sync();
                return true;
            };

            if (tryBind()) return;

            try {
                const observer = new MutationObserver(() => {
                    if (tryBind()) {
                        try { observer.disconnect(); } catch (e) {}
                    }
                });
                observer.observe(document.body, { childList: true, subtree: true });
                setTimeout(() => {
                    try { observer.disconnect(); } catch (e) {}
                }, 15000);
            } catch (e) {
            }
        }

        getAttachmentContext() {
            try {
                const input = (this._attachmentInputEl && this._attachmentInputEl.isConnected)
                    ? this._attachmentInputEl
                    : this._getUploadFileInput();
                const liveFiles = input ? Array.from(input.files || []) : [];
                const list = liveFiles.length
                    ? liveFiles.map(f => ({ name: f?.name || '', type: f?.type || '', size: Number(f?.size || 0) || 0 }))
                    : (this._cachedAttachmentInfo || []);

                const items = (list || []).filter(x => x && x.name);
                if (!items.length) return '';
                const lines = items.map(f => {
                    const meta = [f.type || '', Number.isFinite(f.size) ? formatBytes(f.size) : ''].filter(Boolean).join(', ');
                    return `- ${f.name}${meta ? ` (${meta})` : ''}`;
                });
                return `用户已在网页对话中添加附件：\n${lines.join('\n')}`;
            } catch (e) {
                return '';
            }
        }

        findTextarea() {
            if (this._cachedTextarea && this._cachedTextarea.isConnected) {
                this._maybeInitAttachmentTracking();
                return this._cachedTextarea;
            }

            let textarea = null;

            if (this._cachedSelector) {
                textarea = document.querySelector(this._cachedSelector);
                if (textarea) {
                    this._cachedTextarea = textarea;
                    this._maybeInitAttachmentTracking();
                    return textarea;
                }
            }

            for (const selector of this.textareaSelectors) {
                textarea = document.querySelector(selector);
                if (textarea) {
                    this._cachedTextarea = textarea;
                    this._cachedSelector = selector;
                    this._maybeInitAttachmentTracking();
                    break;
                }
            }

            if (!textarea) {
                console.error("未找到文本框");
                return null;
            }

            return textarea;
        }

        getTextareaContent(textarea) {
            if (!textarea) return "";
            if ((textarea.tagName || '').toLowerCase() === 'textarea') {
                return textarea.value || "";
            }
            return textarea.innerText || textarea.textContent || "";
        }

        setTextareaContent(textarea, content) {
            if (!textarea) return;

            let shouldDispatchSyntheticEvents = true;

            if (textarea.tagName.toLowerCase() === 'textarea') {
                const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
                if (setter) {
                    setter.call(textarea, content);
                } else {
                    textarea.value = content;
                }
            } else {
                const lexicalEditor = textarea.__lexicalEditor;
                if (lexicalEditor && typeof lexicalEditor.getEditorState === 'function' && typeof lexicalEditor.parseEditorState === 'function' && typeof lexicalEditor.setEditorState === 'function') {
                    try {
                        const baseState = lexicalEditor.getEditorState();
                        const baseJson = baseState && typeof baseState.toJSON === 'function' ? baseState.toJSON() : null;
                        const rootBase = baseJson?.root || {};
                        const paraProto = (rootBase.children || []).find(c => c && c.type === 'paragraph') || { direction: 'ltr', format: '', indent: 0, type: 'paragraph', version: 1, textFormat: 0 };
                        const textProto = (paraProto.children || []).find(c => c && c.type === 'text') || { detail: 0, format: 0, mode: 'normal', style: '', type: 'text', version: 1 };

                        const next = {
                            root: {
                                children: [
                                    {
                                        ...paraProto,
                                        children: [
                                            {
                                                ...textProto,
                                                text: String(content ?? '')
                                            }
                                        ]
                                    }
                                ],
                                direction: rootBase.direction ?? 'ltr',
                                format: rootBase.format ?? '',
                                indent: rootBase.indent ?? 0,
                                type: rootBase.type ?? 'root',
                                version: rootBase.version ?? 1
                            }
                        };

                        const parsed = lexicalEditor.parseEditorState(JSON.stringify(next));
                        lexicalEditor.setEditorState(parsed);
                        if (typeof lexicalEditor.focus === 'function') {
                            lexicalEditor.focus();
                        } else {
                            textarea.focus();
                        }
                        return;
                    } catch (e) {
                    }
                }
                try {
                    textarea.focus();

                    const selection = window.getSelection?.();
                    if (selection && typeof selection.removeAllRanges === 'function') {
                        const range = document.createRange();
                        range.selectNodeContents(textarea);
                        selection.removeAllRanges();
                        selection.addRange(range);
                    }

                    const canExec = typeof document.execCommand === 'function';
                    let ok = false;
                    if (canExec) {
                        try {
                            document.execCommand('insertText', false, content);
                            const after = (textarea.innerText || textarea.textContent || '').trim();
                            if (after === String(content || '').trim()) {
                                ok = true;
                            } else {
                                if (selection && typeof selection.removeAllRanges === 'function') {
                                    const range2 = document.createRange();
                                    range2.selectNodeContents(textarea);
                                    selection.removeAllRanges();
                                    selection.addRange(range2);
                                }
                                document.execCommand('insertText', false, '');

                                if (selection && typeof selection.removeAllRanges === 'function') {
                                    const range3 = document.createRange();
                                    range3.selectNodeContents(textarea);
                                    selection.removeAllRanges();
                                    selection.addRange(range3);
                                }
                                document.execCommand('insertText', false, content);
                                const after2 = (textarea.innerText || textarea.textContent || '').trim();
                                ok = after2 === String(content || '').trim();
                            }
                        } catch (e) {
                            ok = false;
                        }
                    }

                    if (!ok) {
                        textarea.textContent = content;
                        shouldDispatchSyntheticEvents = true;
                    } else {
                        shouldDispatchSyntheticEvents = false;
                    }
                } catch (e) {
                    textarea.textContent = content;
                    shouldDispatchSyntheticEvents = true;
                }
            }

            if (shouldDispatchSyntheticEvents) {
                const inputEvent = typeof InputEvent !== 'undefined'
                    ? new InputEvent('input', { bubbles: true, cancelable: true, data: content, inputType: 'insertText' })
                    : new Event('input', { bubbles: true });
                textarea.dispatchEvent(inputEvent);
                textarea.dispatchEvent(new Event('change', { bubbles: true }));
                textarea.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Unidentified' }));
            }
            
            textarea.focus();
        }

        showSuccessNotification(message = "提示词已添加！") {
            return this.notificationManager.showSuccess(message);
        }

        showWarningNotification(message = "警告！") {
            return this.notificationManager.showWarning(message);
        }

        showInfoNotification(message = "信息") {
            return this.notificationManager.showInfo(message);
        }
    }

    class APIService {
        constructor(configManager) {
            this.configManager = configManager;
            this.currentRequest = null;
        }

        getStorageData() {
            const config = this.configManager.getConfig();
            return {
                key: config.apiKey,
                baseUrl: config.baseUrl,
                model: config.model
            };
        }

        getSystemPrompt() {
            const selectedTemplateId = this.configManager.getSelectedTemplate();
            const template = this.configManager.getTemplateById(selectedTemplateId);
            return template?.systemPrompt || OPTIMIZE_TEMPLATES.basic.systemPrompt;
        }

        async optimizePrompt(input, extraContext = '') {
            const storageData = this.getStorageData();
            const defaultPrompt = this.getSystemPrompt();

            if (!storageData.key) {
                throw new Error("API_KEY_MISSING");
            }

            if (!storageData.baseUrl) {
                throw new Error("API_URL_MISSING");
            }

            const systemPrompt = defaultPrompt;

            const modelToUse = storageData.model || 'gpt-3.5-turbo';

            let optimized;
            
            try {
                if (this.currentRequest && typeof this.currentRequest.abort === 'function') {
                    try { this.currentRequest.abort(); } catch (e) {}
                }
                optimized = await this.optimizePromptWithCustomAPI(
                    storageData.baseUrl,
                    storageData.key,
                    modelToUse,
                    systemPrompt,
                    input,
                    extraContext
                );
            } catch (error) {
                console.warn(`API 调用失败：${error.message}`);
                throw error;
            }

            if (!optimized || !optimized.trim()) {
                throw new Error("未收到 API 的有效响应");
            }

            return this.cleanOptimizedResult(optimized.trim(), input);
        }

        abortCurrentRequest() {
            if (this.currentRequest && typeof this.currentRequest.abort === 'function') {
                try {
                    this.currentRequest.abort();
                } catch (e) {}
            }
            this.currentRequest = null;
        }

        cleanOptimizedResult(optimized, originalInput) {
            let result = optimized;

            result = result.replace(/<think[\s\S]*?<\/think>/gi, '');
            result = result.replace(/<\/??think\s*>/gi, '');
            
            result = result.replace(/需要优化的用户提示词：[\s\S]*?请输出精准化后的提示词：/g, '');
            
            result = result.trim();
            
            if (result.startsWith(originalInput)) {
                result = result.substring(originalInput.length).trim();
            }
            
            if (result.endsWith(originalInput)) {
                result = result.substring(0, result.length - originalInput.length).trim();
            }
            
            return result;
        }

        async optimizePromptWithCustomAPI(baseUrl, apiKey, model, systemPrompt, input, extraContext = '') {
            return new Promise((resolve, reject) => {
                const url = new URL('/v1/chat/completions', baseUrl);
                
                const extra = (extraContext && String(extraContext).trim())
                    ? `\n\n附加上下文（供你理解用户真实意图，不要原样复述）：\n${String(extraContext).trim()}\n\n请在优化后的提示词中，明确且自然地利用这些上下文信息（例如提到“基于我上传的某某文件/图片”）。\n`
                    : '';

                const userPrompt = `请将以下泛泛而谈的用户提示词转换为精准、具体的描述。${extra}

重要说明：
- 你的任务是优化提示词文本本身，而不是回答或执行提示词的内容
- 请直接输出改进后的提示词，不要对提示词内容进行回应
- 不要输出任何思考过程、推理过程或 <think> 标签内容，仅输出最终提示词
- 将抽象概念转换为具体要求，增加针对性和可操作性

需要优化的用户提示词：
${input}

请输出精准化后的提示词：`;
                
                const req = GM_xmlhttpRequest({
                    method: "POST",
                    url: url.toString(),
                    headers: {
                        "Authorization": `Bearer ${apiKey}`,
                        "Content-Type": "application/json"
                    },
                    data: JSON.stringify({
                        model: model,
                        messages: [
                            { role: "system", content: systemPrompt },
                            { role: "user", content: userPrompt }
                        ],
                        max_tokens: 5000,
                        temperature: 0.1
                    }),
                    timeout: CONFIG.API_TIMEOUT,
                    onload: (response) => {
                        if (this.currentRequest === req) this.currentRequest = null;
                        if (response.status >= 200 && response.status < 300) {
                            try {
                                const data = JSON.parse(response.responseText);
                                const content = data.choices?.[0]?.message?.content;
                                if (content) {
                                    resolve(content);
                                } else {
                                    reject(new Error("响应中无内容"));
                                }
                            } catch (error) {
                                reject(new Error(`解析响应失败：${error.message}`));
                            }
                        } else {
                            try {
                                const errorData = JSON.parse(response.responseText);
                                reject(new Error(`API 错误：${response.status} - ${errorData.error?.message || '未知错误'}`));
                            } catch {
                                reject(new Error(`API 错误：${response.status}`));
                            }
                        }
                    },
                    onerror: (error) => {
                        if (this.currentRequest === req) this.currentRequest = null;
                        const msg = (error && (error.error || error.message)) ? (error.error || error.message) : `${error}`;
                        if (String(msg).toLowerCase().includes('abort')) {
                            reject(new Error('REQUEST_ABORTED'));
                            return;
                        }
                        reject(new Error(`网络错误：${msg}`));
                    },
                    ontimeout: () => {
                        if (this.currentRequest === req) this.currentRequest = null;
                        reject(new Error("请求超时"));
                    },
                    onabort: () => {
                        if (this.currentRequest === req) this.currentRequest = null;
                        reject(new Error('REQUEST_ABORTED'));
                    }
                });

                this.currentRequest = req;
            });
        }
    }

    class OptimizeButton {
        constructor(domManager, apiService, configManager) {
            this.domManager = domManager;
            this.apiService = apiService;
            this.configManager = configManager;
            this.suppressNextClick = false;
            this.button = null;
            this.undoStacks = new WeakMap();
            this.runSeq = 0;
            this.activeRunSeq = 0;
        }

        addButton() {
            try {
                const textarea = this.domManager.findTextarea();
                        
                if (!textarea) {
                    return false;
                }

                if (document.getElementById('gpt-optimize-btn')) {
                    return true;
                }

                this.injectButtonStyles();
                
                const button = this.createButton();
                this.updateButtonTitle(button);
                document.body.appendChild(button);
                return true;
                
            } catch (error) {
                console.error("添加按钮时出错：", error);
                return false;
            }
        }

        injectButtonStyles() {
            if (!document.querySelector('#gpt-optimize-button-styles')) {
                const style = document.createElement('style');
                style.id = 'gpt-optimize-button-styles';
                style.textContent = STYLES.button;
                document.head.appendChild(style);
            }
        }

        createButton() {
            const button = document.createElement("button");
            button.id = "gpt-optimize-btn";
            button.title = "优化提示词";
            button.style.cssText = ButtonStyles.getButtonStyles();

            const savedPosRaw = GM_getValue('gpt_optimize_btn_position', null);
            if (savedPosRaw) {
                try {
                    const savedPos = typeof savedPosRaw === 'string' ? JSON.parse(savedPosRaw) : savedPosRaw;
                    if (savedPos && Number.isFinite(savedPos.left) && Number.isFinite(savedPos.top)) {
                        button.style.left = `${savedPos.left}px`;
                        button.style.top = `${savedPos.top}px`;
                        button.style.right = 'auto';
                        button.style.bottom = 'auto';
                    }
                } catch (e) {
                }
            }
            
            const svgIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            svgIcon.setAttribute("width", "24");
            svgIcon.setAttribute("height", "24");
            svgIcon.setAttribute("viewBox", "0 0 24 24");
            svgIcon.setAttribute("fill", "none");
            svgIcon.setAttribute("stroke", "currentColor");
            svgIcon.setAttribute("stroke-width", "2");
            svgIcon.setAttribute("stroke-linecap", "round");
            svgIcon.setAttribute("stroke-linejoin", "round");
            svgIcon.classList.add('gpt-optimize-icon');
            
            const iconPath1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
            iconPath1.setAttribute("d", "m12 3-1.912 5.813a2 2 0 0 1-1.262 1.262L3 12l5.813 1.912a2 2 0 0 1 1.262 1.262L12 21l1.912-5.813a2 2 0 0 1 1.262-1.262L21 12l-5.813-1.912a2 2 0 0 1-1.262-1.262Z");
            iconPath1.classList.add('gpt-optimize-star', 'gpt-optimize-star--2');
            const iconPath2 = document.createElementNS("http://www.w3.org/2000/svg", "path");
            iconPath2.setAttribute("d", "M5 3v4");
            iconPath2.classList.add('gpt-optimize-star', 'gpt-optimize-star--1');
            const iconPath3 = document.createElementNS("http://www.w3.org/2000/svg", "path");
            iconPath3.setAttribute("d", "M3 5h4");
            iconPath3.classList.add('gpt-optimize-star', 'gpt-optimize-star--1');
            const iconPath4 = document.createElementNS("http://www.w3.org/2000/svg", "path");
            iconPath4.setAttribute("d", "M19 17v4");
            iconPath4.classList.add('gpt-optimize-star', 'gpt-optimize-star--3');
            const iconPath5 = document.createElementNS("http://www.w3.org/2000/svg", "path");
            iconPath5.setAttribute("d", "M17 19h4");
            iconPath5.classList.add('gpt-optimize-star', 'gpt-optimize-star--3');
            
            svgIcon.appendChild(iconPath1);
            svgIcon.appendChild(iconPath2);
            svgIcon.appendChild(iconPath3);
            svgIcon.appendChild(iconPath4);
            svgIcon.appendChild(iconPath5);
            button.appendChild(svgIcon);

            ButtonStyles.applyHoverEffects(button);

            const dragState = {
                pointerId: null,
                startX: 0,
                startY: 0,
                startLeft: 0,
                startTop: 0,
                dragging: false,
                rafPending: false,
                nextLeft: 0,
                nextTop: 0,
                prevTransition: ''
            };

            const clampToViewport = (left, top) => {
                const margin = 8;
                const maxLeft = Math.max(margin, window.innerWidth - button.offsetWidth - margin);
                const maxTop = Math.max(margin, window.innerHeight - button.offsetHeight - margin);
                return {
                    left: Math.min(maxLeft, Math.max(margin, left)),
                    top: Math.min(maxTop, Math.max(margin, top))
                };
            };

            const applyNextPosition = () => {
                dragState.rafPending = false;
                const { left, top } = clampToViewport(dragState.nextLeft, dragState.nextTop);
                button.style.left = `${left}px`;
                button.style.top = `${top}px`;
            };

            button.addEventListener('pointerdown', (e) => {
                if (e.button !== undefined && e.button !== 0) return;
                if (button.dataset.loading === 'true') return;

                const rect = button.getBoundingClientRect();
                button.style.left = `${rect.left}px`;
                button.style.top = `${rect.top}px`;
                button.style.right = 'auto';
                button.style.bottom = 'auto';

                dragState.pointerId = e.pointerId;
                dragState.startX = e.clientX;
                dragState.startY = e.clientY;
                dragState.startLeft = rect.left;
                dragState.startTop = rect.top;
                dragState.dragging = false;
                dragState.prevTransition = button.style.transition;
                button.style.transition = 'none';
                button.dataset.dragging = 'true';
                button.setPointerCapture(e.pointerId);
            });

            button.addEventListener('pointermove', (e) => {
                if (dragState.pointerId === null || e.pointerId !== dragState.pointerId) return;

                const dx = e.clientX - dragState.startX;
                const dy = e.clientY - dragState.startY;
                if (!dragState.dragging && (Math.abs(dx) >= CONFIG.DRAG_THRESHOLD_PX || Math.abs(dy) >= CONFIG.DRAG_THRESHOLD_PX)) {
                    dragState.dragging = true;
                    this.suppressNextClick = true;
                }

                if (!dragState.dragging) return;

                dragState.nextLeft = dragState.startLeft + dx;
                dragState.nextTop = dragState.startTop + dy;
                if (!dragState.rafPending) {
                    dragState.rafPending = true;
                    requestAnimationFrame(applyNextPosition);
                }
            });

            const finishDrag = () => {
                if (dragState.pointerId === null) return;
                dragState.pointerId = null;
                delete button.dataset.dragging;
                button.style.transition = dragState.prevTransition;
                button.style.transform = 'scale(1)';
                button.style.backgroundColor = "#10a37f";

                if (dragState.dragging) {
                    const rect = button.getBoundingClientRect();
                    GM_setValue('gpt_optimize_btn_position', JSON.stringify({ left: rect.left, top: rect.top }));
                }
                dragState.dragging = false;
            };

            button.addEventListener('pointerup', finishDrag);
            button.addEventListener('pointercancel', finishDrag);

            button.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                this.showTemplateMenu(button, e.clientX, e.clientY);
            });

            button.onclick = () => {
                if (this.suppressNextClick) {
                    this.suppressNextClick = false;
                    return;
                }
                if (button.dataset.loading === 'true') {
                    this.stopOptimize();
                    return;
                }
                this.handleOptimizeClick(button);
            };

            this.button = button;
            return button;
        }

        triggerOptimize() {
            if (!this.button) {
                this.addButton();
            }
            if (!this.button) return;
            this.handleOptimizeClick(this.button);
        }

        stopOptimize() {
            if (!this.activeRunSeq) {
                this.domManager.showInfoNotification('当前没有进行中的优化');
                return;
            }
            this.apiService.abortCurrentRequest();
            this.activeRunSeq = 0;
            if (this.button) {
                ButtonStyles.setLoadingState(this.button, false);
            }
            this.domManager.showInfoNotification('已停止优化');
        }

        pushUndo(textarea, value) {
            if (!textarea) return;
            const stack = this.undoStacks.get(textarea) || [];
            stack.push(value);
            if (stack.length > 20) stack.shift();
            this.undoStacks.set(textarea, stack);
        }

        undoOptimize() {
            const textarea = this.domManager.findTextarea();
            if (!textarea) {
                this.domManager.showWarningNotification('未找到输入框');
                return;
            }
            const stack = this.undoStacks.get(textarea) || [];
            if (!stack.length) {
                this.domManager.showInfoNotification('没有可撤销的记录');
                return;
            }
            const prev = stack.pop();
            this.undoStacks.set(textarea, stack);
            this.domManager.setTextareaContent(textarea, prev);
            this.domManager.showSuccessNotification('已撤销');
        }

        async handleOptimizeClick(button) {
            const seq = ++this.runSeq;
            this.activeRunSeq = seq;
            try {
                ButtonStyles.setLoadingState(button, true);

                if (!this.configManager.isConfigured()) {
                    alert("请先配置 API\n\n点击浏览器右上角扩展图标【poter】→ ⚙️ 打开设置面板 → 打开 API 配置");
                    ButtonStyles.setLoadingState(button, false);
                    return;
                }

                const textarea = this.domManager.findTextarea();
                if (!textarea) {
                    alert("请输入要优化的文本");
                    return;
                }

                const input = this.domManager.getTextareaContent(textarea);
                if (!input.trim()) {
                    alert("请输入要优化的文本");
                    return;
                }

                this.pushUndo(textarea, input);

                const attachmentContext = this.domManager.getAttachmentContext();
                const optimized = await this.apiService.optimizePrompt(input, attachmentContext);

                if (this.activeRunSeq !== seq) {
                    return;
                }
                        
                this.domManager.setTextareaContent(textarea, optimized.trim());
                this.domManager.showSuccessNotification();
                
            } catch (error) {
                console.error("错误：", error);

                if (error?.message === 'REQUEST_ABORTED') {
                    return;
                }
                        
                if (error.message === "API_KEY_MISSING" || error.message === "API_URL_MISSING") {
                    alert("API 配置不完整\n\n请打开设置面板重新配置：\n点击浏览器右上角扩展图标【poter】→ ⚙️ 打开设置面板 → 打开 API 配置");
                } else {
                    alert(`错误：${error.message}`);
                }
            } finally {
                if (this.activeRunSeq === seq) {
                    this.activeRunSeq = 0;
                    ButtonStyles.setLoadingState(button, false);
                }
            }
        }

        showTemplateMenu(button, x, y) {
            const menu = document.createElement('div');
            menu.id = 'gpt-optimize-template-menu';
            menu.style.cssText = `
                position: fixed;
                left: ${x}px;
                top: ${y}px;
                z-index: 10001;
                background: white;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
                padding: 8px 0;
                min-width: 200px;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 14px;
            `;

            const currentTemplate = this.configManager.getSelectedTemplate();
            const templates = this.configManager.getTemplateList();

            templates.forEach(template => {
                const menuItem = document.createElement('div');
                menuItem.style.cssText = `
                    padding: 10px 16px;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    transition: background 0.2s;
                `;

                const textWrapper = document.createElement('div');
                textWrapper.style.cssText = `
                    display: flex;
                    align-items: baseline;
                    flex: 1;
                    min-width: 0; /* Prevents overflow issues in flex children */
                `;

                const nameSpan = document.createElement('span');
                nameSpan.textContent = template.name;
                nameSpan.style.cssText = `
                    font-weight: 500;
                    min-width: 160px; /* Adjust as needed */
                    flex-shrink: 0; /* Prevent shrinking */
                `;

                const descSpan = document.createElement('span');
                descSpan.textContent = template.description || '';
                descSpan.style.cssText = `
                    font-size: 12px;
                    color: #666;
                    margin-left: 12px;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    max-width: 300px; /* Add max-width to ensure truncation */
                `;

                const checkIcon = document.createElement('span');
                checkIcon.textContent = template.id === currentTemplate ? '✓' : '';
                checkIcon.style.cssText = `
                    color: #10a37f;
                    font-weight: bold;
                    font-size: 16px;
                    margin-left: 12px;
                `;

                textWrapper.appendChild(nameSpan);
                textWrapper.appendChild(descSpan);

                menuItem.appendChild(textWrapper);
                menuItem.appendChild(checkIcon);

                menuItem.addEventListener('mouseenter', () => {
                    menuItem.style.background = '#f3f4f6';
                });

                menuItem.addEventListener('mouseleave', () => {
                    menuItem.style.background = 'transparent';
                });

                menuItem.addEventListener('click', () => {
                    this.configManager.setSelectedTemplate(template.id);
                    this.updateButtonTitle(button);
                    document.body.removeChild(menu);
                    this.domManager.showSuccessNotification(`已切换到：${template.name}`);
                });

                menu.appendChild(menuItem);
            });

            document.body.appendChild(menu);

            const closeMenu = (e) => {
                if (!menu.contains(e.target)) {
                    document.body.removeChild(menu);
                    document.removeEventListener('click', closeMenu);
                }
            };

            setTimeout(() => {
                document.addEventListener('click', closeMenu);
            }, 0);
        }

        updateButtonTitle(button) {
            const currentTemplate = this.configManager.getSelectedTemplate();
            const template = this.configManager.getTemplateById(currentTemplate) || OPTIMIZE_TEMPLATES.basic;
            button.title = `${template.name}\n${template.description || ''}`;
        }
    }

    // ==================== 初始化 ====================
    function parseHotkey(str) {
        const raw = (str || '').trim();
        if (!raw) return null;
        const parts = raw.split('+').map(s => s.trim()).filter(Boolean);
        const binding = { ctrl: false, alt: false, shift: false, meta: false, key: '' };
        for (const p of parts) {
            const t = p.toLowerCase();
            if (t === 'ctrl' || t === 'control') binding.ctrl = true;
            else if (t === 'alt') binding.alt = true;
            else if (t === 'shift') binding.shift = true;
            else if (t === 'meta' || t === 'cmd' || t === 'command' || t === 'win') binding.meta = true;
            else binding.key = p;
        }
        if (!binding.key) return null;
        return binding;
    }

    function hotkeyMatches(e, binding) {
        if (!binding) return false;
        if (!!e.ctrlKey !== !!binding.ctrl) return false;
        if (!!e.altKey !== !!binding.alt) return false;
        if (!!e.shiftKey !== !!binding.shift) return false;
        if (!!e.metaKey !== !!binding.meta) return false;
        const k = (e.key || '').toLowerCase();
        const bk = (binding.key || '').toLowerCase();
        if (!bk) return false;
        return k === bk;
    }

    function getHotkeyConfig() {
        const defaults = {
            start: 'Ctrl+Y',
            stop: 'Ctrl+O',
            undo: 'Ctrl+Shift+P'
        };

        const startRaw = GM_getValue('hotkey_start', '__unset__');
        const stopRaw = GM_getValue('hotkey_stop', '__unset__');
        const undoRaw = GM_getValue('hotkey_undo', '__unset__');

        const start = startRaw === '__unset__' ? defaults.start : startRaw;
        const stop = stopRaw === '__unset__' ? defaults.stop : stopRaw;
        const undo = undoRaw === '__unset__' ? defaults.undo : undoRaw;

        if (startRaw === '__unset__') GM_setValue('hotkey_start', defaults.start);
        if (stopRaw === '__unset__') GM_setValue('hotkey_stop', defaults.stop);
        if (undoRaw === '__unset__') GM_setValue('hotkey_undo', defaults.undo);

        return {
            start: parseHotkey(start),
            stop: parseHotkey(stop),
            undo: parseHotkey(undo),
            raw: { start, stop, undo },
            defaults
        };
    }

    function showSettingsPanel(configManager, optimizeButton, domManager, hotkeys) {
        try {
            let style = document.querySelector('#gpt-optimize-settings-styles');
            if (!style) {
                style = document.createElement('style');
                style.id = 'gpt-optimize-settings-styles';
                style.textContent = `${STYLES.modal}\n${STYLES.settings}`;
            }
            document.head.appendChild(style);

            const doc = parseTemplateHTML(SETTINGS_TEMPLATE);
            const overlay = doc.querySelector('.gpt-optimize-modal-overlay');
            const templateSelect = overlay.querySelector('#settings-template-select');
            const apiStatus = overlay.querySelector('#settings-api-status');

            const currentHostEl = overlay.querySelector('#settings-current-host');
            const siteStatus = overlay.querySelector('#settings-site-status');
            const addCurrentSiteBtn = overlay.querySelector('#settings-add-current-site');
            const siteInput = overlay.querySelector('#settings-site-input');
            const addSiteBtn = overlay.querySelector('#settings-add-site');
            const sitesListEl = overlay.querySelector('#settings-sites-list');

            const hotkeyStart = overlay.querySelector('#settings-hotkey-start');
            const hotkeyStop = overlay.querySelector('#settings-hotkey-stop');
            const hotkeyUndo = overlay.querySelector('#settings-hotkey-undo');

            const refreshApiStatus = () => {
                const ok = !!configManager.isConfigured();
                apiStatus.textContent = ok ? '已配置' : '未配置';
                apiStatus.classList.remove('is-ok', 'is-warn');
                apiStatus.classList.add(ok ? 'is-ok' : 'is-warn');
            };

            const refreshHotkeys = () => {
                const cfg = getHotkeyConfig();
                hotkeyStart.value = cfg.raw.start || '';
                hotkeyStop.value = cfg.raw.stop || '';
                hotkeyUndo.value = cfg.raw.undo || '';
            };

            const refreshTemplates = () => {
                const templates = configManager.getTemplateList();
                const current = configManager.getSelectedTemplate();
                templateSelect.textContent = '';
                templates.forEach(t => {
                    const opt = document.createElement('option');
                    opt.value = t.id;
                    opt.textContent = t.name;
                    templateSelect.appendChild(opt);
                });
                templateSelect.value = current;
            };

            const refreshSites = () => {
                const host = (location.hostname || '').toLowerCase();
                if (currentHostEl) currentHostEl.textContent = host || '(无)';
                const enabled = isSiteEnabled(host);
                if (siteStatus) {
                    siteStatus.textContent = enabled ? '已启用' : '未启用';
                    siteStatus.classList.remove('is-ok', 'is-warn');
                    siteStatus.classList.add(enabled ? 'is-ok' : 'is-warn');
                }

                if (!sitesListEl) return;
                const sites = getEnabledSites();
                sitesListEl.replaceChildren();
                sites.forEach((s) => {
                    const row = document.createElement('div');
                    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid #e5e7eb;border-radius:10px;margin-bottom:8px;background:#fff;';

                    const left = document.createElement('div');
                    left.style.cssText = 'min-width:0;flex:1;';
                    const name = document.createElement('div');
                    name.style.cssText = 'font-size:13px;font-weight:600;color:#111827;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    name.textContent = s;
                    left.appendChild(name);

                    const btn = document.createElement('button');
                    btn.className = 'gpt-optimize-modal-btn gpt-optimize-modal-btn-secondary';
                    btn.textContent = '移除';
                    btn.style.padding = '6px 10px';
                    btn.onclick = () => {
                        const next = getEnabledSites().filter(x => x !== s);
                        setEnabledSites(next);
                        refreshSites();
                        domManager?.showSuccessNotification('已移除网站');
                    };

                    row.appendChild(left);
                    row.appendChild(btn);
                    sitesListEl.appendChild(row);
                });
            };

            if (addCurrentSiteBtn) {
                addCurrentSiteBtn.onclick = () => {
                    const host = (location.hostname || '').toLowerCase();
                    if (!host) return;
                    setEnabledSites([...getEnabledSites(), host]);
                    refreshSites();
                    domManager?.showSuccessNotification('已添加网站，请刷新页面生效');
                };
            }

            if (addSiteBtn) {
                addSiteBtn.onclick = () => {
                    const val = normalizeSitePattern(siteInput?.value || '');
                    if (!val) return;
                    setEnabledSites([...getEnabledSites(), val]);
                    if (siteInput) siteInput.value = '';
                    refreshSites();
                    domManager?.showSuccessNotification('已添加网站，请刷新页面生效');
                };
            }

            overlay.querySelector('#settings-open-api').onclick = async () => {
                await configManager.showConfigPanel(false);
                refreshApiStatus();
            };

            overlay.querySelector('#settings-open-prompt-manager').onclick = async () => {
                await configManager.showPromptManagerPanel();
                refreshTemplates();
                if (optimizeButton?.button) {
                    optimizeButton.updateButtonTitle(optimizeButton.button);
                }
            };

            templateSelect.addEventListener('change', () => {
                const next = templateSelect.value;
                configManager.setSelectedTemplate(next);
                if (optimizeButton?.button) {
                    optimizeButton.updateButtonTitle(optimizeButton.button);
                }
                const tpl = configManager.getTemplateById(next);
                domManager.showSuccessNotification(tpl?.name ? `已切换到：${tpl.name}` : '模板已切换');
            });

            overlay.querySelector('#settings-save-hotkeys').onclick = () => {
                const startRaw = (hotkeyStart.value || '').trim();
                const stopRaw = (hotkeyStop.value || '').trim();
                const undoRaw = (hotkeyUndo.value || '').trim();

                if (startRaw && !parseHotkey(startRaw)) {
                    alert('开始快捷键格式无效');
                    return;
                }
                if (stopRaw && !parseHotkey(stopRaw)) {
                    alert('停止快捷键格式无效');
                    return;
                }
                if (undoRaw && !parseHotkey(undoRaw)) {
                    alert('撤销快捷键格式无效');
                    return;
                }

                GM_setValue('hotkey_start', startRaw);
                GM_setValue('hotkey_stop', stopRaw);
                GM_setValue('hotkey_undo', undoRaw);
                hotkeys.refresh();
                domManager.showSuccessNotification('快捷键已更新');
            };

            overlay.querySelector('#settings-reset-hotkeys').onclick = () => {
                const cfg = getHotkeyConfig();
                GM_setValue('hotkey_start', cfg.defaults.start);
                GM_setValue('hotkey_stop', cfg.defaults.stop);
                GM_setValue('hotkey_undo', cfg.defaults.undo);
                hotkeys.refresh();
                refreshHotkeys();
                domManager.showSuccessNotification('已重置快捷键');
            };

            overlay.querySelector('#settings-clear-config').onclick = () => {
                if (confirm('确定要清除所有配置吗？')) {
                    GM_deleteValue("api_base_url");
                    GM_deleteValue("api_key");
                    GM_deleteValue("api_model");
                    GM_deleteValue("is_configured");
                    GM_deleteValue("selected_template");
                    GM_deleteValue("custom_templates");
                    GM_deleteValue("builtin_template_overrides");
                    GM_deleteValue("hotkey_start");
                    GM_deleteValue("hotkey_stop");
                    GM_deleteValue("hotkey_undo");
                    alert('配置已清除，请刷新页面后重新配置');
                }
            };

            const close = () => {
                if (overlay.parentNode) {
                    document.body.removeChild(overlay);
                }
                document.removeEventListener('keydown', onKeyDown);
            };

            const onKeyDown = (e) => {
                if (e.key === 'Escape') close();
            };
            document.addEventListener('keydown', onKeyDown);

            overlay.onclick = (e) => {
                if (e.target === overlay) close();
            };
            overlay.querySelector('#settings-close').onclick = close;
            overlay.querySelector('#settings-close-x').onclick = close;

            refreshApiStatus();
            refreshTemplates();
            refreshHotkeys();
            refreshSites();
            document.body.appendChild(overlay);
        } catch (e) {
            console.error('打开设置面板失败：', e);
        }
    }

    function setupHotkeys(optimizeButton) {
        let cfg = getHotkeyConfig();
        const refresh = () => { cfg = getHotkeyConfig(); };
        document.addEventListener('keydown', (e) => {
            if (hotkeyMatches(e, cfg.start)) {
                e.preventDefault();
                optimizeButton.triggerOptimize();
                return;
            }
            if (hotkeyMatches(e, cfg.stop)) {
                e.preventDefault();
                optimizeButton.stopOptimize();
                return;
            }
            if (hotkeyMatches(e, cfg.undo)) {
                e.preventDefault();
                optimizeButton.undoOptimize();
                return;
            }
        }, true);
        return { refresh };
    }

    function init() {
        let isInitialized = false;
        
        const configManager = new ConfigManager();
        const domManager = new DOMManager();
        const apiService = new APIService(configManager);
        const optimizeButton = new OptimizeButton(domManager, apiService, configManager);
        const enabledForThisSite = isSiteEnabled(location.hostname);
        const hotkeys = enabledForThisSite ? setupHotkeys(optimizeButton) : { refresh: () => {} };
        const openSettingsPanel = () => showSettingsPanel(configManager, optimizeButton, domManager, hotkeys);
        
        if (enabledForThisSite) {
            const maxAttempts = CONFIG.MAX_RETRIES;
            let attempts = 0;

            let abandoned = false;
            let pendingTimer = null;
            let observer = null;

            function cleanup() {
                if (pendingTimer) {
                    clearTimeout(pendingTimer);
                    pendingTimer = null;
                }
                if (observer) {
                    observer.disconnect();
                    observer = null;
                }
            }

            function scheduleTryAdd(delay) {
                if (isInitialized || abandoned) return;
                if (pendingTimer) return;
                pendingTimer = setTimeout(() => {
                    pendingTimer = null;
                    tryAddButton();
                }, delay);
            }

            function tryAddButton() {
                if (isInitialized || abandoned) {
                    cleanup();
                    return;
                }

                attempts++;
                if (optimizeButton.addButton()) {
                    isInitialized = true;
                    cleanup();
                    return;
                }
                if (attempts < maxAttempts) {
                    scheduleTryAdd(CONFIG.RETRY_DELAY);
                } else {
                    abandoned = true;
                    cleanup();
                    console.error("经过所有尝试后仍无法添加按钮");
                }
            }

            scheduleTryAdd(1000);

            observer = new MutationObserver(() => {
                if (isInitialized || abandoned) {
                    cleanup();
                    return;
                }
                if (!document.getElementById('gpt-optimize-btn')) {
                    scheduleTryAdd(1000);
                }
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        }

        if (typeof GM_registerMenuCommand !== 'undefined') {
            GM_registerMenuCommand('⚙️ 打开设置面板', () => {
                openSettingsPanel();
            });
        }
    }

    if (globalThis.__GM_READY__ && typeof globalThis.__GM_READY__.then === 'function') {
        globalThis.__GM_READY__.then(init);
    } else {
        init();
    }
})();
