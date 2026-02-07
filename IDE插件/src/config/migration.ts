import * as vscode from 'vscode';
import { logger } from '../utils/logger';

/**
 * Migrate old 'poter' configurations to new namespace.
 * Also handles migrating API Key to SecretStorage.
 */
export async function migrateOldConfig(context: vscode.ExtensionContext): Promise<void> {
    const MIGRATION_KEY = 'poter.migration.v1';
    if (context.globalState.get(MIGRATION_KEY)) {
        logger.info('Configuration already migrated, skipping.');
        return;
    }

    const pterConfig = vscode.workspace.getConfiguration('pter');
    const poterConfig = vscode.workspace.getConfiguration('poter');

    logger.info('Starting configuration migration...');

    // 1. Migrate API Configuration
    const oldApiUrl = pterConfig.get<string>('api.url');
    const newApiBaseUrl = poterConfig.get<string>('api.baseUrl');
    if (oldApiUrl && (!newApiBaseUrl || newApiBaseUrl === 'https://api.openai.com/v1')) { // check if new is default or empty
        // Ensure we don't overwrite if user already configured poter, unless it's default
        // But actually, safe to migrate if pter has value and it's different.
        // Let's stick to simple logic: if pter exists and is not empty, migrate.
        // Note: default for poter.api.baseUrl is https://api.openai.com/v1. 
        // If old user changed pter.api.url, we want to bring it over.

        const oldInspect = pterConfig.inspect('api.url');
        if (oldInspect?.globalValue || oldInspect?.workspaceValue) {
            logger.info(`Migrating api.url: ${oldApiUrl} -> api.baseUrl`);
            await poterConfig.update('api.baseUrl', oldApiUrl, vscode.ConfigurationTarget.Global);
        }
    }

    const oldModel = pterConfig.get<string>('api.model');
    const oldModelInspect = pterConfig.inspect('api.model');
    if (oldModel && (oldModelInspect?.globalValue || oldModelInspect?.workspaceValue)) {
        logger.info(`Migrating api.model: ${oldModel} -> api.model`);
        await poterConfig.update('api.model', oldModel, vscode.ConfigurationTarget.Global);
    }

    // 2. Migrate API Key to SecretStorage
    const oldApiKey = pterConfig.get<string>('api.key');
    if (oldApiKey) {
        logger.info('Migrating API Key to SecretStorage');
        await context.secrets.store('poter.apiKey', oldApiKey);
        // Clean up old key for security
        await pterConfig.update('api.key', undefined, vscode.ConfigurationTarget.Global);
        await pterConfig.update('api.key', undefined, vscode.ConfigurationTarget.Workspace);
    }

    // 3. Migrate Workspace Settings
    // pter.workspace.maxDepth -> poter.behavior.maxPromptChars (No, that's different)
    // Actually, pter.workspace.maxDepth/maxFiles/excludePatterns seem to have no direct equivalent in new poter config 
    // except poter.context.* which are mostly about *indexing*. 
    // Spec says: pter.workspace.* -> poter.context.*
    // let's map them as best as possible.

    // pter.workspace.excludePatterns -> poter.context.workspaceIndexExcludeGlobs
    const oldExclude = pterConfig.get<string[]>('workspace.excludePatterns');
    const oldExcludeInspect = pterConfig.inspect('workspace.excludePatterns');
    if (oldExclude && (oldExcludeInspect?.globalValue || oldExcludeInspect?.workspaceValue)) {
        logger.info('Migrating workspace.excludePatterns -> context.workspaceIndexExcludeGlobs');
        await poterConfig.update('context.workspaceIndexExcludeGlobs', oldExclude, vscode.ConfigurationTarget.Global);
    }

    // 4. Migrate UI Settings
    const oldShowSuccess = pterConfig.get<boolean>('ui.showSuccessMessage');
    const oldShowSuccessInspect = pterConfig.inspect('ui.showSuccessMessage');
    if (oldShowSuccess !== undefined && (oldShowSuccessInspect?.globalValue || oldShowSuccessInspect?.workspaceValue)) {
        // Old: showSuccessMessage (default false). New: enableNotifications (default true).
        // If user set showSuccessMessage to true, they want notifications.
        // If user set it to false (default), they might want notifications or not.
        // It's a bit ambiguous. But let's assume if they explicitly enabled it, we enable notifications.
        // Actually, showSuccessMessage was "show success prompt". 
        // enableNotifications controls all notifications?
        // Let's just migrate if it was explicitly set.
        logger.info(`Migrating ui.showSuccessMessage (${oldShowSuccess}) -> ui.enableNotifications`);
        await poterConfig.update('ui.enableNotifications', oldShowSuccess, vscode.ConfigurationTarget.Global);
    }

    await context.globalState.update(MIGRATION_KEY, true);
    logger.info('Configuration migration completed.');
}
