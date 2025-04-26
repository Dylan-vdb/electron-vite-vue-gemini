// Export the refactored agent classes
export { BaseAgent } from './BaseAgent.js';
export { FileSystemAgent } from './FileSystemAgent.js';

// Example usage (commented out)

import { FileSystemAgent } from './FileSystemAgent.js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Use absolute path to load .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });


async function main() {
    const agent = new FileSystemAgent();
    console.log('apiKey', process.env.GEMINI_API_KEY)
    try {
        const initResult = await agent.initialize({
            apiKey: process.env.GEMINI_API_KEY,
            mcpServerArgs: [
                '-y',
                '@modelcontextprotocol/server-filesystem',
                'D:\\Documents'                    // Example Windows path
            ]
        });

        if (!initResult.success) {
            console.error('Agent initialization failed:', initResult.error);
            return;
        }

        // Example usage
        const testPrompts = [
            // 'List files in D:\\Documents',
            // 'Create a new folder named "test" in D:\\Documents. In that folder create a file named "test.txt" with the content "Hello, World!"',
            'In D:\\Documents\\test create a file named "testInside.txt" with the content "Hello, World Too!"',
            // 'What is the weather like?' // Should get a text response explaining this is for filesystem operations only
        ];

        for (const prompt of testPrompts) {
            console.log(`\n--- Testing: "${prompt}" ---`);
            const result = await agent.processFileSystemRequest(prompt);
            
            if (result.success) {
                console.log('Success:', result.result);
            } else if (result.message) {
                console.log('Message:', result.message);
            } else {
                console.log('Error:', result.error);
            }
        }

    } catch (error) {
        console.error('Unexpected error:', error);
    } finally {
        await agent.cleanup();
    }
}

// Uncomment to run the example
main();
