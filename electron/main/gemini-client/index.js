import { GoogleGenAI } from '@google/genai';
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

class GeminiClientWrapper {
    constructor() {
        this.model = null;
        this.apiKey = null;
        this.mcpClient = null;
        this.mcpTools = null;
        this.chat = null;
    }

    async initialize(config) {
        try {
            // console.log('[Gemini] Initializing client with config:', { ...config, apiKey: '[REDACTED]' });
            this.apiKey = config.apiKey;
            
            // Initialize MCP Client
            const serverParams = new StdioClientTransport({
                command: "npx",
                args: [
                    "-y",
                    "@modelcontextprotocol/server-filesystem",
                    "D:\\Documents",
                    "C:",
                    "C:\\Code"
                ]
            });

            this.mcpClient = new Client({
                name: "example-client",
                version: "1.0.0"
            });

            await this.mcpClient.connect(serverParams);
            
           // Get MCP tools
           const mcpToolsResponse = await this.mcpClient.listTools();
// In your initialize function, modify the mcpTools mapping:
this.mcpTools = mcpToolsResponse.tools.map((tool) => {
    // Create a simplified parameters object with deep cleaning of additionalProperties
    const cleanSchema = (schema) => {
        if (typeof schema !== 'object' || schema === null) return schema;
        
        const cleaned = { ...schema };
        delete cleaned.additionalProperties;
        delete cleaned.$schema;
        
        if (cleaned.properties) {
            cleaned.properties = Object.fromEntries(
                Object.entries(cleaned.properties).map(([key, value]) => [key, cleanSchema(value)])
            );
        }
        
        if (cleaned.items) {
            cleaned.items = cleanSchema(cleaned.items);
        }
        
        return cleaned;
    };

    const simplifiedParameters = cleanSchema(tool.inputSchema);

    return {
        name: tool.name,
        description: tool.description,
        parameters: simplifiedParameters
    };
});
console.log('[Gemini] Formatted Tools with Simplified Schema:', JSON.stringify(this.mcpTools, null, 2));
            // Initialize Gemini
            this.model = new GoogleGenAI({ apiKey: this.apiKey });
            
            // Initialize chat with the generative model
            this.chat = this.model.chats.create({
                model: "gemini-1.5-pro-latest",
                // model: "gemini-2.5-flash-preview-4-17",
                config:{
                    tools: [{
                        functionDeclarations: this.mcpTools
                    }],
                },
                history: [
                    {
                      role: "user",
                      parts: [{ text: "Hello" }],
                    },
                    {
                      role: "model",
                      parts: [{ text: "Great to meet you. What would you like to know?" }],
                    },
                  ],
            })

         
            
            // console.log('[Gemini] Client initialized successfully');
            return { success: true };
        } catch (error) {
            console.error('[Gemini] Initialization failed:', error);
            return { success: false, error: error.message };
        }
    }

    async sendMessage(prompt) {
        try {
            console.log('[Gemini] Sending message:', { prompt: prompt.substring(0, 100) + '...' });
            if (!this.model || !this.mcpClient || !this.mcpTools || !this.chat) {
                throw new Error('Gemini client not initialized');
            }

            // Send the user's message to the chat
            const result = await this.chat.sendMessage({message: prompt}); 
            const response = result; 

            console.log('[Gemini] Initial Response:', JSON.stringify(result, null, 2));

            if (response?.candidates?.[0]?.content?.parts) {
                const parts = response.candidates[0].content.parts;
                let functionCallPart = null;

                // Check if the model wants to call a function
                for (const part of parts) {
                    if (part.functionCall) {
                        functionCallPart = part.functionCall;
                        break; // Assume only one function call per turn for now
                    }
                }

                if (functionCallPart) {
                    const functionName = functionCallPart.name;
                    const functionArgs = functionCallPart.args;

                    console.log(`[Gemini] Model requests function call: ${functionName}`);
                    console.log(`[Gemini] Arguments:`, functionArgs);

                    // --- FIX: Call the actual tool with the correct arguments ---
                    let toolResultContent;
                    try {
                        const toolResponse = await this.mcpClient.callTool({
                            name: functionName,
                            arguments: functionArgs // Pass the arguments from the model
                        });
                        console.log(`[Gemini] Tool Response from MCP:`, toolResponse);
                        // --- IMPORTANT: Adapt based on actual toolResponse structure ---
                        // Assuming toolResponse.result is the data to send back
                        toolResultContent = toolResponse.content

                    } catch (toolError) {
                         console.error(`[Gemini] Error calling MCP tool '${functionName}':`, toolError);
                         // Inform the model that the tool execution failed
                         toolResultContent = { error: `Failed to execute tool ${functionName}: ${toolError.message}` };
                    }


                    // --- Send the function response back to the model ---
                    console.log(`[Gemini] Sending function response back to model:`, toolResultContent);
                    // TODO Fix what happens here.
                    const functionResponseResult = await this.chat.sendMessage({
                        message: {
                            role: "function",
                            parts: [{
                                functionResponse: {
                                    name: functionName,
                                    response: {
                                        name: functionName,
                                        content: toolResultContent
                                    }
                                }
                            }]
                        }
                    });

                    const finalResponse = functionResponseResult;
                    console.log('[Gemini] Final Response after function call:', JSON.stringify(finalResponse, null, 2));

                    // --- Extract text from the FINAL response ---
                    const finalText = finalResponse?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join('\n') || "Function called, but no text response generated.";
                    return { success: true, message: finalText };

                } else {
                    // --- Handle regular text response (no function call) ---
                    const text = parts.map(p => p.text).filter(Boolean).join('\n'); // Combine text from all parts
                     console.log("[Gemini] Model's text response:", text);
                     if (text) {
                         return { success: true, message: text };
                     } else {
                         console.warn("[Gemini] Received response with no text and no function call.");
                         return { success: true, message: "" }; // Or handle as an error/empty response
                     }
                }
            } else {
                 console.warn('[Gemini] Received an empty or invalid response structure.');
                return { success: false, error: 'Received an empty or invalid response structure.' };
            }
        } catch (error) {
            console.error('[Gemini] Message sending failed:', error);
             // Check for specific API errors if possible
             if (error.message) {
                 return { success: false, error: error.message };
             }
             return { success: false, error: 'An unknown error occurred during message sending.' };
        }
    }

    async cleanup() {
        if (this.mcpClient) {
            await this.mcpClient.close();
        }
    }
}

export const geminiClient = new GeminiClientWrapper();