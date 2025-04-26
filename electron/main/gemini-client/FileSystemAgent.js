import { BaseAgent } from './BaseAgent.js';

export class FileSystemAgent extends BaseAgent {
    constructor(options = {}) {
        // Set filesystem-specific defaults
        const defaultOptions = {
            clientName: 'filesystem-agent',
            mcpServerArgs: [
                '-y',
                '@modelcontextprotocol/server-filesystem'
            ],
            systemInstruction: `You are a highly specialized AI agent responsible for translating user requests into function calls for interacting with a local file system.
                Your available tools allow you to list directories, read files, write files, create directories, and delete files/directories.
                Carefully analyze the user's request and determine the single most appropriate file system tool to call from the provided list.
                Ensure you extract and format the arguments (like file paths, content, directory names) exactly as required by the chosen function's schema.
                If the user's request is ambiguous, unclear, or does not directly map to a file system operation, do not call a function and explain the issue.
                Prioritize accuracy and safety in file operations. Always confirm paths and actions if the request seems potentially destructive or vague.
                Your ONLY output should be a function call when a suitable tool is identified and the arguments are clear, or a text explanation if no function call is appropriate. Do not engage in general conversation.`
        };

        // Merge user options with defaults
        super({
            ...defaultOptions,
            ...options,
            // Ensure mcpServerArgs includes both default and user-provided paths
            mcpServerArgs: [
                ...defaultOptions.mcpServerArgs,
                ...(options.mcpServerArgs || [])
            ]
        });
    }

    /**
     * Process a filesystem-specific request
     * @param {string} prompt The user's filesystem operation request
     */
    async processFileSystemRequest(prompt) {
        return this.processRequest(prompt);
    }
}