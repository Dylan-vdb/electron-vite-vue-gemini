import { GoogleGenAI } from '@google/genai';

// Define Gemini function declaration schema types
const FunctionDeclarationSchemaType = {
    STRING: 'STRING',
    NUMBER: 'NUMBER',
    BOOLEAN: 'BOOLEAN',
    ARRAY: 'ARRAY',
    OBJECT: 'OBJECT'
};
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// Helper function to recursively clean schema for Gemini function declarations
const cleanSchemaForGemini = (schema) => {
    if (typeof schema !== 'object' || schema === null) {
        return schema;
    }

    const cleaned = { ...schema };

    // Remove properties problematic for Gemini's function calling
    delete cleaned.additionalProperties;
    delete cleaned.$schema;

    // Map JSON schema types to Gemini types
    if (cleaned.type === 'integer') {
        cleaned.type = FunctionDeclarationSchemaType.NUMBER;
    } else if (cleaned.type === 'string') {
        cleaned.type = FunctionDeclarationSchemaType.STRING;
    } else if (cleaned.type === 'boolean') {
        cleaned.type = FunctionDeclarationSchemaType.BOOLEAN;
    } else if (cleaned.type === 'array') {
        cleaned.type = FunctionDeclarationSchemaType.ARRAY;
    } else if (cleaned.type === 'object') {
        cleaned.type = FunctionDeclarationSchemaType.OBJECT;
    }

    // Recursively clean properties
    if (cleaned.properties) {
        cleaned.properties = Object.fromEntries(
            Object.entries(cleaned.properties).map(([key, value]) => [key, cleanSchemaForGemini(value)])
        );
    }

    // Recursively clean items schema for arrays
    if (cleaned.items) {
        cleaned.items = cleanSchemaForGemini(cleaned.items);
    }

    return cleaned;
};

export class BaseAgent {
    constructor(options = {}) {
        this.genAI = null;          // GoogleGenerativeAI instance
        this.model = null;          // The specific Gemini model instance
        this.apiKey = null;
        this.mcpClient = null;
        this.mcpTools = null;       // Formatted tools for Gemini
        this.rawMcpTools = null;    // Original tools from MCP
        this.isInitialized = false;
        
        // Default configuration that can be overridden
        this.mcpServerCommand = options.mcpServerCommand || "npx";
        this.mcpServerArgs = options.mcpServerArgs || [];
        this.modelName = options.modelName || "gemini-1.5-pro-latest";
        this.clientName = options.clientName || "mcp-agent";
        this.clientVersion = options.clientVersion || "1.0.0";
        this.systemInstruction = options.systemInstruction || "";
    }

    /**
     * Initializes the agent with MCP and Gemini configurations
     * @param {object} config Configuration object
     * @param {string} config.apiKey Gemini API key
     * @param {string} [config.modelName] Gemini model name
     * @param {string} [config.mcpServerCommand] MCP server command
     * @param {string[]} config.mcpServerArgs MCP server arguments
     * @param {string} [config.systemInstruction] Custom system instruction for Gemini
     */
    async initialize(config) {
        if (this.isInitialized) {
            console.log(`[${this.clientName}] Already initialized.`);
            return { success: true };
        }

        try {
            console.log(`[${this.clientName}] Initializing agent...`);
            if (!config || !config.apiKey || !config.mcpServerArgs) {
                throw new Error("Initialization requires apiKey and mcpServerArgs in config.");
            }

            this.apiKey = config.apiKey;
            this.modelName = config.modelName || this.modelName;
            this.mcpServerCommand = config.mcpServerCommand || this.mcpServerCommand;
            this.mcpServerArgs = config.mcpServerArgs;
            this.systemInstruction = config.systemInstruction || this.systemInstruction;

            await this.initializeMcpClient();
            await this.initializeGemini();

            this.isInitialized = true;
            console.log(`[${this.clientName}] Agent initialized successfully.`);
            return { success: true };
        } catch (error) {
            console.error(`[${this.clientName}] Initialization failed:`, error);
            this.isInitialized = false;
            await this.cleanup();
            return { success: false, error: error.message };
        }
    }

    /**
     * Initializes the MCP client and retrieves available tools
     * @private
     */
    async initializeMcpClient() {
        console.log(`[${this.clientName}] Starting MCP server with command: ${this.mcpServerCommand} ${this.mcpServerArgs.join(' ')}`);
        const serverParams = new StdioClientTransport({
            command: this.mcpServerCommand,
            args: this.mcpServerArgs
        });

        this.mcpClient = new Client({
            name: this.clientName,
            version: this.clientVersion
        });

        await this.mcpClient.connect(serverParams);
        console.log(`[${this.clientName}] MCP Client connected.`);

        const mcpToolsResponse = await this.mcpClient.listTools();
        this.rawMcpTools = mcpToolsResponse.tools;

        this.mcpTools = this.rawMcpTools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            parameters: cleanSchemaForGemini(tool.inputSchema)
        }));

        console.log(`[${this.clientName}] MCP Tools formatted for Gemini.`);
    }

    /**
     * Initializes the Gemini model with the configured settings
     * @private
     */
    async initializeGemini() {
        this.genAI = new GoogleGenAI({ apiKey: this.apiKey });
        this.model = this.genAI.models;
        console.log(`[${this.clientName}] Gemini model initialized.`);
    }

    /**
     * Processes a user prompt through Gemini and executes the resulting function call
     * @param {string} prompt User's request
     * @returns {Promise<{success: boolean, result?: any, message?: string, error?: string}>}
     */
    async processRequest(prompt) {
        if (!this.isInitialized) {
            console.error(`[${this.clientName}] Agent not initialized. Call initialize() first.`);
            return { success: false, error: 'Agent not initialized.' };
        }

        if (!prompt?.trim()) {
            return { success: false, error: 'Prompt cannot be empty.' };
        }

        try {
            console.log(`[${this.clientName}] Processing request: "${prompt.substring(0, 100)}${prompt.length > 100 ? '...' : ''}"`);            
            const result = await this.model.generateContent({
                model: this.modelName,
                contents: prompt,
                config: {
                    toolConfig: {
                        functionCallingConfig: {
                            mode: 'ANY',
                            allowedFunctionNames: this.mcpTools.map(tool => tool.name)
                        }
                    },
                    tools: [{ functionDeclarations: this.mcpTools }],
                    systemPrompt: this.systemInstruction
                }
            });
            const response = await result;
            
            if (response.functionCalls?.length > 0) {
                return await this.executeFunctionCall(response.functionCalls[0]);
            } else if (response.text) {
                console.log(`[${this.clientName}] Gemini responded with text:`, response.text);
                return { success: true, message: response.text };
            }

            return { 
                success: false, 
                error: 'Gemini did not provide a usable response (no function call or text).' 
            };
        } catch (error) {
            console.error(`[${this.clientName}] Failed to process request:`, error);
            return { 
                success: false, 
                error: error.message || 'An unknown error occurred during request processing.' 
            };
        }
    }

    /**
     * Executes a function call through the MCP client
     * @private
     * @param {object} functionCall The function call object from Gemini
     * @returns {Promise<{success: boolean, result?: any, error?: string}>}
     */
    async executeFunctionCall(functionCall) {
        const { name: functionName, args: functionArgs } = functionCall;

        if (!this.rawMcpTools.some(tool => tool.name === functionName)) {
            console.error(`[${this.clientName}] Gemini requested unknown function: ${functionName}`);
            return { 
                success: false, 
                error: `Gemini requested a function not available via MCP: ${functionName}` 
            };
        }

        try {
            console.log(`[${this.clientName}] Executing function: ${functionName}`);
            const toolResponse = await this.mcpClient.callTool({
                name: functionName,
                arguments: functionArgs
            });
            
            return {
                success: true,
                result: toolResponse.content
            };
        } catch (error) {
            console.error(`[${this.clientName}] Error executing function '${functionName}':`, error);
            return { 
                success: false, 
                error: `Failed to execute function ${functionName}: ${error.message}` 
            };
        }
    }

    /**
     * Cleans up resources and closes connections
     */
    async cleanup() {
        if (this.mcpClient) {
            console.log(`[${this.clientName}] Closing MCP connection...`);
            try {
                await this.mcpClient.close();
                console.log(`[${this.clientName}] MCP connection closed.`);
                this.mcpClient = null;
            } catch (error) {
                console.error(`[${this.clientName}] Error closing MCP connection:`, error);
            }
        }
        this.isInitialized = false;
    }
}