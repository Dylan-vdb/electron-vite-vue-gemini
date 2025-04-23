import { GoogleGenAI } from '@google/genai';
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

class GeminiClientWrapper {
    constructor() {
        this.model = null;
        this.apiKey = null;
        this.mcpClient = null;
        this.mcpTools = null;
    }

    async initialize(config) {
        try {
            console.log('[Gemini] Initializing client with config:', { ...config, apiKey: '[REDACTED]' });
            this.apiKey = config.apiKey;
            
            // Initialize MCP Client
            const serverParams = new StdioClientTransport({
                command: "npx",
                args: ["-y", "@philschmid/weather-mcp"]
            });

            this.mcpClient = new Client({
                name: "example-client",
                version: "1.0.0"
            });

            await this.mcpClient.connect(serverParams);
            
            // Get MCP tools
            const mcpToolsResponse = await this.mcpClient.listTools();
            this.mcpTools = mcpToolsResponse.tools.map((tool) => {
                const parameters = Object.fromEntries(
                    Object.entries(tool.inputSchema).filter(([key]) => !["additionalProperties", "$schema"].includes(key))
                );
                return {
                    name: tool.name,
                    description: tool.description,
                    parameters: parameters
                };
            });

            // Initialize Gemini
            this.model = new GoogleGenAI({ apiKey: this.apiKey });
            
            console.log('[Gemini] Client initialized successfully');
            return { success: true };
        } catch (error) {
            console.error('[Gemini] Initialization failed:', error);
            return { success: false, error: error.message };
        }
    }

    async sendMessage(prompt) {
        try {
            console.log('[Gemini] Sending message:', { prompt: prompt.substring(0, 50) + '...' });
            if (!this.model || !this.mcpClient || !this.mcpTools) {
                throw new Error('Gemini client not initialized');
            }

            const response = await this.model.models.generateContent({
                model: "gemini-2.0-flash",
                contents: prompt,
                config: {
                    tools: [{
                        functionDeclarations: this.mcpTools
                    }],
                },
            });

            if (response.functionCalls && response.functionCalls.length > 0) {
                const functionCall = response.functionCalls[0];
                console.log(`[Gemini] Function to call: ${functionCall.name}`);
                console.log(`[Gemini] Arguments: ${JSON.stringify(functionCall.args)}`);
                
                const result = await this.mcpClient.callTool({
                    name: functionCall.name, 
                    arguments: functionCall.args
                });
                
                return { success: true, message: result.content[0].text };
            } else {
                return { success: true, message: response.text };
            }
        } catch (error) {
            console.error('[Gemini] Message sending failed:', error);
            return { success: false, error: error.message };
        }
    }

    async cleanup() {
        if (this.mcpClient) {
            await this.mcpClient.close();
        }
    }
}

export const geminiClient = new GeminiClientWrapper();