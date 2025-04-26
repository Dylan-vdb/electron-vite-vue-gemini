
<template>
  <div class="gemini-chat">
    <div class="chat-container">
      <div class="messages" ref="messagesContainer">
        <div v-for="message in messages" :key="message.timestamp" :class="['message', message.role]">
          {{ message.content }}
        </div>
      </div>
      <div class="input-container">
        <input
          v-model="userInput"
          @keyup.enter="sendMessage"
          placeholder="Type your message..."
          :disabled="!isInitialized"
        />
        <button @click="sendMessage" :disabled="!isInitialized || !userInput.trim()">
          Send
        </button>
      </div>
    </div>
    <div class="api-key-setup" v-if="!isInitialized">
      <input
        v-model="apiKey"
        type="password"
        placeholder="Enter your Gemini API key"
      />
      <button @click="initializeGemini(false)" :disabled="!apiKey.trim()">
        Initialize
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// @ts-nocheck
import { ref, onMounted } from 'vue';
import type { GeminiMessage } from '../../electron/main/gemini-client/types';

const LOCAL_STORAGE_KEY = 'gemini-api-key';

const userInput = ref('');
const apiKey = ref('');
const isInitialized = ref(false);
const messages = ref<GeminiMessage[]>([]);
const messagesContainer = ref<HTMLElement | null>(null);

onMounted(async () => {
  const storedApiKey = localStorage.getItem(LOCAL_STORAGE_KEY);
  
  if (storedApiKey) {
    apiKey.value = storedApiKey;
    await initializeGemini(true);
  }
});

async function initializeGemini(isAuto: boolean) {
  try {
    console.log('[Frontend] Attempting to initialize with API key length:', apiKey.value.length);
    if (!apiKey.value.trim()) {
      throw new Error('API key cannot be empty');
    }
    const response = await window.geminiAPI.initialize({
      apiKey: apiKey.value,
      mcpServerArgs: ['--workspace', '.'] // Default workspace configuration
    });
    console.log('[Frontend] Initialization response:', response);
    if (response.success) {
      isInitialized.value = true;

      // Save the key to localStorage only if not auto-init (i.e., user just entered it)
      if (!isAuto) {
        localStorage.setItem(LOCAL_STORAGE_KEY, apiKey.value);
      }
      apiKey.value = ''; // Clear API key from memory
    } else {
      if (!isAuto) {
        alert('Failed to initialize Gemini: ' + response.error);
      }
      // If auto-init fails, clear the stored key
      if (isAuto) {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
      }
    }
  } catch (error) {
    if (!isAuto) {
      alert('Error initializing Gemini: ' + error);
    }
    if (isAuto) {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
  }
}

async function sendMessage() {
  const trimmedInput = userInput.value.trim();
  if (!trimmedInput || !isInitialized.value) return;

  // Add user message
  messages.value.push({
    role: 'user',
    content: trimmedInput,
    timestamp: Date.now()
  });

  userInput.value = '';
  scrollToBottom();

  try {
    const response = await window.geminiAPI.sendMessage(trimmedInput);
    if (response.success && response.message) {
      messages.value.push({
        role: 'model',
        content: response.message,
        timestamp: Date.now()
      });
    } else {
      messages.value.push({
        role: 'model',
        content: 'Error: ' + (response.error || 'Unknown error'),
        timestamp: Date.now()
      });
    }
  } catch (error) {
    messages.value.push({
      role: 'model',
      content: 'Error: ' + error,
      timestamp: Date.now()
    });
  }

  scrollToBottom();
}

function scrollToBottom() {
  setTimeout(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
    }
  }, 0);
}
</script>

<style scoped>
.gemini-chat {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

.chat-container {
  border: 1px solid #ddd;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.messages {
  height: 400px;
  overflow-y: auto;
  padding: 20px;
}

.message {
  margin-bottom: 10px;
  padding: 10px;
  border-radius: 8px;
  max-width: 80%;
}

.message.user {
  background: #007bff;
  color: white;
  margin-left: auto;
}

.message.model {
  background: #f1f1f1;
  color: #333;
}

.input-container {
  display: flex;
  padding: 10px;
  border-top: 1px solid #ddd;
}

input {
  flex: 1;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  margin-right: 10px;
}

button {
  padding: 8px 16px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}

button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.api-key-setup {
  margin-top: 20px;
  text-align: center;
}

.api-key-setup input {
  width: 300px;
  margin-right: 10px;
}
</style>

<script lang="ts">
declare global {
  interface Window {
    geminiAPI: {
      initialize: (config: { apiKey: string; mcpServerArgs?: string[] }) => Promise<{ success: boolean; error?: string }>;
      sendMessage: (prompt: string) => Promise<{ success: boolean; message?: string; error?: string }>;
    };
  }
}
</script>