export interface GeminiMessage {
    role: 'user' | 'model';
    content: string;
    timestamp: number;
}

export interface GeminiResponse {
    success: boolean;
    message?: string;
    error?: string;
}

export interface GeminiConfig {
    apiKey: string;
    mcpServerArgs?: string[];
    mcpServerCommand?: string;
    modelName?: string;
}