import { contextBridge, ipcRenderer } from 'electron';
import type { GeminiConfig, GeminiResponse } from '../main/gemini-client/types';

export function setupGeminiAPI(): void {
    contextBridge.exposeInMainWorld('geminiAPI', {
        initialize: (config: GeminiConfig): Promise<GeminiResponse> => 
            ipcRenderer.invoke('gemini:initialize', config),
        
        sendMessage: (prompt: string): Promise<GeminiResponse> => 
            ipcRenderer.invoke('gemini:sendMessage', prompt)
    });
}