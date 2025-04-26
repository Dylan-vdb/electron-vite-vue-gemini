import { GoogleGenAI } from '@google/genai';

export class ChatAgent {
    constructor(options = {}) {
        this.genAI = null;          // GoogleGenerativeAI instance
        this.chat = null;           // The specific Gemini chat instance
        this.apiKey = null;
        this.isInitialized = false;

        // Default configuration that can be overridden
        this.modelName = options.modelName || "gemini-1.5-flash-latest"; // Use a suitable default model
        this.clientName = options.clientName || "chat-agent";
    }

    /**
     * Initializes the chat agent with Gemini configuration
     * @param {object} config Configuration object
     * @param {string} config.apiKey Gemini API key
     * @param {string} [config.modelName] Gemini model name
     */
    async initialize(config) {
        if (this.isInitialized) {
            console.log(`[${this.clientName}] Already initialized.`);
            return { success: true };
        }

        try {
            console.log(`[${this.clientName}] Initializing agent...`);
            if (!config || !config.apiKey) {
                throw new Error("Initialization requires apiKey in config.");
            }

            this.apiKey = config.apiKey;
            this.modelName = config.modelName || this.modelName;

            this.genAI = new GoogleGenAI({ apiKey: this.apiKey });
            this.chat = this.genAI.startChat({ model: this.modelName }); // Correct method is startChat

            this.isInitialized = true;
            console.log(`[${this.clientName}] Agent initialized successfully with model ${this.modelName}.`);
            return { success: true };
        } catch (error) {
            console.error(`[${this.clientName}] Initialization failed:`, error);
            this.isInitialized = false;
            return { success: false, error: error.message };
        }
    }

    /**
     * Sends a message to the Gemini chat
     * @param {string} message The message to send
     * @returns {Promise<{success: boolean, message?: string, error?: string}>}
     */
    async sendMessage(message) {
        if (!this.isInitialized) {
            console.error(`[${this.clientName}] Agent not initialized. Call initialize() first.`);
            return { success: false, error: 'Agent not initialized.' };
        }

        if (!message?.trim()) {
            return { success: false, error: 'Message cannot be empty.' };
        }

        try {
            console.log(`[${this.clientName}] Sending message: "${message.substring(0, 100)}${message.length > 100 ? '...' : ''}"`);
            const result = await this.chat.sendMessage(message);
            const response = await result.response; // Access the response object
            const text = response.text(); // Get the text content

            console.log(`[${this.clientName}] Received response.`);
            return { success: true, message: text };
        } catch (error) {
            console.error(`[${this.clientName}] Failed to send message:`, error);
            return { success: false, error: error.message || 'An unknown error occurred during message sending.' };
        }
    }

    /**
     * Retrieves the chat history
     * @returns {Promise<Array<object>>} The chat history
     */
    async getHistory() {
        if (!this.isInitialized || !this.chat) {
            console.error(`[${this.clientName}] Agent not initialized or chat session not started.`);
            return [];
        }
        try {
            const history = await this.chat.getHistory();
            console.log(`[${this.clientName}] Retrieved chat history.`);
            return history;
        } catch (error) {
            console.error(`[${this.clientName}] Failed to get history:`, error);
            return [];
        }
    }

    /**
     * Cleans up resources (currently just resets state)
     */
    async cleanup() {
        console.log(`[${this.clientName}] Cleaning up agent...`);
        this.genAI = null;
        this.chat = null;
        this.apiKey = null;
        this.isInitialized = false;
        console.log(`[${this.clientName}] Agent cleaned up.`);
    }
}