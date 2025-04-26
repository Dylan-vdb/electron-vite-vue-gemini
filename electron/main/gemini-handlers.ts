// electron/main/gemini-handlers.ts

import { ipcMain } from 'electron';
import { FileSystemAgent } from './gemini-client/FileSystemAgent';
import type { GeminiConfig } from './gemini-client/types';

// Declare variables outside the setup function to maintain state
let fileSystemAgent: FileSystemAgent | null = null;
let isAgentInitializing = false;

export function setupHandlers() {
  console.log('[Gemini Handlers] Setting up IPC handlers...');
  // Setup initialization handler
  ipcMain.handle('gemini:initialize', async (event, config: GeminiConfig) => {
  if (fileSystemAgent?.isInitialized) {
    console.log('[Gemini Handlers] Agent already initialized.');
    return { success: true };
  }
  if (isAgentInitializing) {
     return { success: false, error: 'Initialization already in progress.' };
  }

  console.log('[Gemini Handlers] Initializing FileSystemAgent...');
  isAgentInitializing = true;
  try {
    // Create instance here
    fileSystemAgent = new FileSystemAgent();

    // Ensure the config object structure matches what FileSystemAgent.initialize expects
    // You MUST pass apiKey and mcpServerArgs at a minimum.
    const initConfig = {
        apiKey: config.apiKey, // Make sure apiKey is in your GeminiConfig type/object
        mcpServerArgs: config.mcpServerArgs, // Ensure this is passed from the renderer
        modelName: config.modelName, // Optional
        // mcpServerCommand: config.mcpServerCommand // Optional
    };

    // Call initialize on the instance
    const result = await fileSystemAgent.initialize(initConfig);

    if (!result.success) {
        // Reset agent if initialization failed
        fileSystemAgent = null;
        console.error('[Gemini Handlers] Agent initialization failed:', result.error);
    } else {
        console.log('[Gemini Handlers] Agent initialized successfully.');
    }
    isAgentInitializing = false;
    return result; // Return { success: boolean, error?: string }
  } catch (error: any) {
    console.error('[Gemini Handlers] Critical initialization error:', error);
    fileSystemAgent = null; // Reset on critical error
    isAgentInitializing = false;
    return { success: false, error: error.message || 'Unknown initialization error' };
  }
});

// 5. Update the message sending handler (rename IPC channel for clarity?)
ipcMain.handle('gemini:process-request', async (event, prompt: string) => {
  // Check if the instance exists and is initialized
  if (!fileSystemAgent || !fileSystemAgent.isInitialized) {
    return { success: false, error: 'FileSystemAgent is not initialized.' };
  }

  try {
    // Call the correct method on the instance
    const result = await fileSystemAgent.processFileSystemRequest(prompt);
    return result; // Return { success: boolean, result?: any, message?: string, error?: string }
  } catch (error: any) {
    console.error('[Gemini Handlers] Error processing request:', error);
    return { success: false, error: error.message || 'Unknown processing error' };
  }
});

// Optional: Add cleanup logic if needed, e.g., on app quit
// import { app } from 'electron';
// app.on('will-quit', async () => {
//     if (fileSystemAgent) {
//         console.log('[Gemini Handlers] Cleaning up FileSystemAgent...');
//         await fileSystemAgent.cleanup();
//         fileSystemAgent = null;
//     }
// });




  console.log('[Gemini Handlers] FileSystemAgent IPC handlers registered.');
}