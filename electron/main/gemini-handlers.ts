import { ipcMain } from 'electron';
import { geminiClient } from './gemini-client';
import type { GeminiConfig } from './gemini-client/types';

export function setupGeminiHandlers(): void {
    ipcMain.handle('gemini:initialize', async (_, config: GeminiConfig) => {
        console.log('[IPC] Received initialize request with API key length:', config.apiKey?.length || 0);
        const response = await geminiClient.initialize(config);
        console.log('[IPC] Initialization response:', response);
        return response;
    });

    ipcMain.handle('gemini:sendMessage', async (_, prompt: string) => {
        return geminiClient.sendMessage(prompt);
    });
}