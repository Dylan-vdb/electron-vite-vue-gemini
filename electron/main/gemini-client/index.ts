import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import { GeminiConfig, GeminiResponse } from './types';

class GeminiClientWrapper {
    private client: GoogleGenerativeAI | null = null;
    private model: GenerativeModel | null = null;
    private apiKey: string | null = null;

    initialize(config: GeminiConfig): GeminiResponse {
        try {
            console.log('[Gemini] Initializing client with config:', { ...config, apiKey: '[REDACTED]' });
            this.apiKey = config.apiKey;
            console.log('[Gemini] Creating GoogleGenerativeAI instance...');
            this.client = new GoogleGenerativeAI(this.apiKey);
            console.log('[Gemini] Configuring model with settings...', this.client);
            this.model = this.client.getGenerativeModel({ model: "gemini-2.0-flash", safetySettings: [], generationConfig: { temperature: 0.9, maxOutputTokens: 2048 } });
            console.log('[Gemini] Client initialized successfully');
            return { success: true };
        } catch (error) {
            console.error('[Gemini] Initialization failed:', error);
            return { success: false, error: error.message };
        }
    }

    async sendMessage(prompt: string): Promise<GeminiResponse> {
        try {
            console.log('[Gemini] Sending message:', { prompt: prompt.substring(0, 50) + '...' });
            if (!this.model) {
                console.error('[Gemini] Error: Client not initialized');
                throw new Error('Gemini client not initialized');
            }
            console.log('[Gemini] Generating content...');
            const result = await this.model.generateContent(prompt);
            console.log('[Gemini] Content generated, getting response...');
            const response = await result.response;
            console.log('[Gemini] Extracting text from response...');
            const text = await response.text();
            console.log('[Gemini] Message sent successfully');
            return { success: true, message: text };
        } catch (error) {
            console.error('[Gemini] Message sending failed:', error);
            return { success: false, error: error.message };
        }
    }
}

export const geminiClient = new GeminiClientWrapper();