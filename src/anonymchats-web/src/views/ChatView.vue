<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import BrandMark from '../components/BrandMark.vue';
import { useChat } from '../composables/useChat';
import { useSwipeToReply } from '../composables/useSwipeToReply';
import { getCountryName, getFlagEmoji } from '../services/countryFormatter';
import type { ChatMessage, MessageReply } from '../types/chat';

const chat = useChat();
const state = chat.state;

const messageInput = ref('');
const replyingTo = ref<MessageReply | null>(null);
const chatInputRef = ref<HTMLInputElement | null>(null);
const messageListRef = ref<HTMLElement | null>(null);

const reversedMessages = computed(() => {
  const list = state.messages;
  const result: { msg: ChatMessage; originalIndex: number; isGrouped: boolean }[] = [];

  for (let i = list.length - 1; i >= 0; i--) {
    const msg = list[i];
    const nextMsg = i + 1 < list.length ? list[i + 1] : null;
    const isGrouped = Boolean(!msg.isSystem && nextMsg && !nextMsg.isSystem && nextMsg.isOwn === msg.isOwn);
    result.push({ msg, originalIndex: i, isGrouped });
  }

  return result;
});

const statusDotClass = computed(() => {
  switch (state.connectionState) {
    case 'connected':
      return 'connected';
    case 'connecting':
    case 'reconnecting':
      return 'connecting';
    default:
      return 'disconnected';
  }
});

const remoteCountryFlag = computed(() => getFlagEmoji(state.remotePeer?.countryCode));
const remoteCountryLabel = computed(() => getCountryName(state.remotePeer?.countryCode));

function startReply(message: ChatMessage): void {
  replyingTo.value = { text: message.text, isOwn: message.isOwn };
  chatInputRef.value?.focus();
}

function cancelReply(): void {
  replyingTo.value = null;
}

async function joinQueue(): Promise<void> {
  await chat.joinQueue();
}

async function nextMatch(): Promise<void> {
  replyingTo.value = null;
  await chat.leaveRoom();
  await chat.joinQueue();
}

async function sendMessage(): Promise<void> {
  const trimmed = messageInput.value.trim();
  if (!trimmed) {
    return;
  }

  const reply = replyingTo.value;
  messageInput.value = '';
  replyingTo.value = null;

  chatInputRef.value?.focus();
  await chat.sendText(trimmed, reply);
}

useSwipeToReply(messageListRef, (index) => {
  const msg = state.messages[index];
  if (msg && !msg.isSystem) {
    startReply(msg);
  }
});

watch(messageInput, (val) => {
  void chat.setTyping(Boolean(val.trim()));
});

watch(
  () => state.isInRoom,
  (inRoom) => {
    if (!inRoom) {
      replyingTo.value = null;
    }
  },
);

onMounted(() => {
  void chat.connect();
});

onUnmounted(() => {
  void chat.disconnect();
});
</script>

<template>
  <div class="chat-page">
    <div class="chat-shell">
      <header class="chat-header">
        <div class="header-left">
          <RouterLink to="/" class="brand-link" title="Home">
            <span class="mini-mascot">
              <BrandMark variant="icon" />
            </span>
            <h1 class="brand">AnonymChats</h1>
          </RouterLink>

          <span
            v-if="state.connectionState === 'connected' && state.onlineCount > 0"
            class="online-pill"
            :class="{ 'in-room': state.isInRoom }"
            :title="`${state.onlineCount} online`"
          >
            <span class="status-dot connected"></span>
            <span>{{ state.onlineCount }}</span>
            <span class="online-label">online</span>
          </span>
          <span v-else class="status-dot" :class="statusDotClass" :title="state.connectionState"></span>
        </div>

        <div v-if="state.isInRoom" class="header-right">
          <div v-if="state.remotePeer" class="peer-badges">
            <span class="badge" :title="state.remotePeer.countryCode">
              {{ remoteCountryFlag }} {{ remoteCountryLabel }}
            </span>
          </div>

          <span
            v-if="state.isEncryptionReady && state.securityCode"
            class="security-badge"
            title="If this matches the other person's code, nobody is in the middle (MLS Epoch Authenticator)"
          >
            🔒 <span class="e2ee-prefix">E2EE · </span><strong>{{ state.securityCode }}</strong>
          </span>
        </div>
      </header>

      <main v-if="!state.isInRoom" class="lobby">
        <div class="lobby-card">
          <div class="lobby-mascot" :class="{ waiting: state.isWaiting }" aria-hidden="true">
            <template v-if="state.isWaiting">
              <span class="radar-ring ring-1"></span>
              <span class="radar-ring ring-2"></span>
            </template>
            <div class="mascot-circle">
              <BrandMark variant="lobby" />
            </div>
          </div>

          <h2>{{ state.isWaiting ? 'Finding a match...' : 'Ready to chat?' }}</h2>
          <p>
            Every message is encrypted in your browser with <strong>OpenMLS (RFC 9420)</strong>.
            No accounts, no history, and the server can't read a word.
          </p>

          <button
            type="button"
            class="btn btn-primary btn-lg"
            :disabled="state.isWaiting || state.connectionState !== 'connected'"
            @click="joinQueue"
          >
            <template v-if="state.isWaiting">
              <span class="spinner"></span>
              <span>Looking for someone...</span>
            </template>
            <template v-else-if="state.connectionState !== 'connected'">
              <span>Connecting...</span>
            </template>
            <template v-else>
              <span>Start a Chat</span>
            </template>
          </button>

          <div class="trust-chips">
            <span class="trust-chip">OpenMLS</span>
            <span class="trust-chip">Anonymous</span>
            <span class="trust-chip">No logs</span>
          </div>

          <div v-if="state.messages.length > 0" class="last-status">
            {{ state.messages[state.messages.length - 1].text }}
          </div>
        </div>
      </main>

      <template v-else>
        <main ref="messageListRef" class="message-list">
          <div v-if="state.isPeerTyping" class="msg-row peer typing-row" aria-live="polite" aria-label="Stranger is typing">
            <div class="msg-bubble typing-bubble">
              <span class="typing-dot"></span>
              <span class="typing-dot"></span>
              <span class="typing-dot"></span>
            </div>
          </div>

          <template v-for="item in reversedMessages" :key="item.msg.id">
            <div v-if="item.msg.isSystem" class="msg-system">
              {{ item.msg.text }}
            </div>

            <div
              v-else
              class="msg-row"
              :class="[item.msg.isOwn ? 'own' : 'peer', { grouped: item.isGrouped }]"
              :data-msg-index="item.originalIndex"
            >
              <div class="msg-bubble" @dblclick="startReply(item.msg)">
                <div v-if="item.msg.reply" class="msg-quote" :class="item.msg.reply.isOwn ? 'quote-own' : 'quote-peer'">
                  <div class="quote-author">{{ item.msg.reply.isOwn ? 'You' : 'Stranger' }}</div>
                  <div class="quote-text">{{ item.msg.reply.text }}</div>
                </div>
                <div class="msg-text">{{ item.msg.text }}</div>
              </div>

              <button
                type="button"
                class="btn-reply"
                title="Reply"
                aria-label="Reply"
                tabindex="-1"
                @mousedown.prevent
                @click="startReply(item.msg)"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
                  <path d="M9 14L4 9L9 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
                  <path d="M20 20V13C20 10.79 18.21 9 16 9H4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>
          </template>
        </main>

        <div class="chat-composer">
          <div v-if="replyingTo" class="reply-preview" :class="replyingTo.isOwn ? 'preview-own' : 'preview-peer'">
            <div class="reply-preview-body">
              <span class="reply-preview-author">{{ replyingTo.isOwn ? 'You' : 'Stranger' }}</span>
              <span class="reply-preview-text">{{ replyingTo.text }}</span>
            </div>
            <button
              type="button"
              class="btn-reply-cancel"
              tabindex="-1"
              aria-label="Cancel reply"
              @mousedown.prevent
              @click="cancelReply"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
                <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" />
              </svg>
            </button>
          </div>

          <form class="chat-input-bar" autocomplete="off" @submit.prevent="sendMessage">
            <button
              type="button"
              class="btn btn-secondary btn-next"
              title="Next match"
              aria-label="Next match"
              @click="nextMatch"
            >
              <svg class="next-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                <path d="M5 5L14 12L5 19V5Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" />
                <path d="M19 5V19" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
              </svg>
              <span class="next-label">Next</span>
            </button>

            <input
              ref="chatInputRef"
              v-model="messageInput"
              type="search"
              inputmode="text"
              class="chat-input"
              :disabled="!state.isEncryptionReady"
              maxlength="2000"
              enterkeyhint="send"
              autocomplete="off"
              autocorrect="on"
              autocapitalize="sentences"
              spellcheck="true"
              data-form-type="other"
              data-lpignore="true"
              :placeholder="state.isEncryptionReady ? 'Type an encrypted message...' : 'Setting up encryption...'"
            />

            <button
              type="submit"
              class="btn btn-primary btn-send"
              tabindex="-1"
              aria-label="Send"
              :disabled="!state.isEncryptionReady || !messageInput.trim()"
              @mousedown.prevent
            >
              <svg class="send-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
                <path d="M21 3L10 14M21 3L14 21L10 14M21 3L3 10L10 14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <span class="send-label">Send</span>
            </button>
          </form>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.chat-page {
  width: 100%;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

.chat-shell {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  width: 100%;
  max-width: 100%;
  margin: 0;
  background: var(--ac-surface-soft);
  color: var(--ac-ink);
  overflow: hidden;
}

.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px 10px;
  padding: max(10px, env(safe-area-inset-top)) 14px 10px;
  background: var(--ac-surface);
  border-bottom: 1px solid var(--ac-border);
  flex-wrap: wrap;
  flex-shrink: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  max-width: 100%;
}

.brand-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
  padding: 2px 8px 2px 2px;
  border-radius: var(--radius-pill);
  transition: opacity 0.15s ease;
  min-width: 0;
}

.brand-link:hover {
  opacity: 0.85;
}

.mini-mascot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
}

.brand {
  font-family: var(--font-display);
  font-size: 1.02rem;
  font-weight: 700;
  margin: 0;
  color: var(--ac-ink);
  white-space: nowrap;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}

.status-dot.connected {
  background: var(--ac-emerald);
  box-shadow: 0 0 0 3px var(--ac-emerald-soft);
}

.status-dot.connecting {
  background: var(--ac-amber);
  box-shadow: 0 0 0 3px var(--ac-amber-soft);
}

.status-dot.disconnected {
  background: var(--ac-rose);
  box-shadow: 0 0 0 3px var(--ac-rose-soft);
}

.online-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--ac-emerald-soft);
  border: 1px solid rgba(16, 185, 129, 0.28);
  color: var(--ac-emerald-ink);
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
}

.online-pill .status-dot.connected {
  box-shadow: none;
}

@media (max-width: 519.98px) {
  .online-pill.in-room .online-label {
    display: none;
  }
}

.peer-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.badge {
  font-size: 0.74rem;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--ac-accent-soft);
  color: var(--ac-accent-ink);
  font-weight: 600;
  white-space: nowrap;
}

.security-badge {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--ac-emerald-soft);
  border: 1px solid rgba(16, 185, 129, 0.3);
  color: var(--ac-emerald-ink);
  white-space: nowrap;
}

.e2ee-prefix {
  display: none;
}

.lobby {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px 14px;
  overflow-y: auto;
}

.lobby-card {
  width: 100%;
  max-width: 430px;
  text-align: center;
  background: var(--ac-surface);
  border: 1px solid var(--ac-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--ac-shadow-card);
  padding: 28px 22px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.lobby-mascot {
  position: relative;
  width: 84px;
  height: 84px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.mascot-circle {
  position: relative;
  z-index: 2;
  width: 78px;
  height: 78px;
  border-radius: 22px;
  background: var(--ac-accent-soft);
  border: 1px solid rgba(79, 70, 229, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: ac-float 3.6s ease-in-out infinite;
}

.radar-ring {
  position: absolute;
  inset: 0;
  border-radius: 24px;
  border: 2px solid var(--ac-accent);
  animation: ac-pulse-ring 2s cubic-bezier(0.2, 0.8, 0.2, 1) infinite;
}

.ring-2 {
  animation-delay: 1s;
  border-color: var(--ac-emerald);
}

.lobby-card h2 {
  margin: 0 0 8px;
  font-size: 1.35rem;
  line-height: 1.25;
}

.lobby-card p {
  margin: 0 0 22px;
  color: var(--ac-ink-muted);
  font-size: 0.92rem;
  line-height: 1.55;
  font-weight: 400;
}

.trust-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 16px;
}

.trust-chip {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--ac-ink-muted);
  background: var(--ac-surface-muted);
  border-radius: var(--radius-pill);
  padding: 5px 11px;
}

.last-status {
  margin-top: 14px;
  padding: 8px 14px;
  border-radius: var(--radius-pill);
  background: var(--ac-amber-soft);
  border: 1px solid rgba(245, 158, 11, 0.35);
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--ac-amber-ink);
}

.message-list {
  flex: 1;
  display: flex;
  flex-direction: column-reverse;
  gap: 7px;
  padding: 14px 12px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch;
  background: var(--ac-surface-soft);
}

.msg-system {
  align-self: center;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ac-ink-muted);
  background: var(--ac-surface-muted);
  border: 1px solid var(--ac-border);
  padding: 4px 12px;
  margin: 4px 0;
  border-radius: var(--radius-pill);
  text-align: center;
  max-width: 92%;
}

.msg-row {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  flex-shrink: 0;
  animation: ac-pop-in 0.2s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.msg-row.grouped {
  margin-bottom: -4px;
}

.msg-row.own {
  justify-content: flex-end;
}

.msg-row.own .btn-reply {
  order: -1;
}

.msg-row.peer {
  justify-content: flex-start;
}

.btn-reply {
  display: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--ac-border-strong);
  background: var(--ac-surface);
  color: var(--ac-ink-muted);
  align-items: center;
  justify-content: center;
  padding: 0;
  flex-shrink: 0;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease, transform 0.12s ease, background-color 0.15s ease, color 0.15s ease;
}

.btn-reply:hover {
  opacity: 1;
  background: var(--ac-accent-soft);
  color: var(--ac-accent);
  transform: scale(1.06);
}

@media (min-width: 768px) and (hover: hover) and (pointer: fine) {
  .btn-reply {
    display: inline-flex;
  }

  .msg-row:hover .btn-reply,
  .btn-reply:focus-visible {
    opacity: 1;
  }
}

.msg-quote {
  border-radius: 10px;
  padding: 5px 9px;
  margin-bottom: 5px;
  font-size: 0.8rem;
  line-height: 1.35;
}

.msg-row.own .msg-quote {
  background: rgba(255, 255, 255, 0.18);
  border-left: 3px solid #ffffff;
}

.msg-row.peer .msg-quote {
  background: var(--ac-accent-soft);
  border-left: 3px solid var(--ac-accent);
}

.quote-author {
  font-size: 0.72rem;
  font-weight: 700;
  margin-bottom: 2px;
}

.msg-row.own .quote-author,
.msg-row.own .quote-text {
  color: #ffffff;
}

.msg-row.peer .quote-author {
  color: var(--ac-accent-ink);
}

.quote-text {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  opacity: 0.92;
}

.msg-bubble {
  max-width: 82%;
  padding: 9px 14px;
  border-radius: 18px;
  line-height: 1.42;
  word-break: break-word;
  font-size: 0.94rem;
  font-weight: 400;
}

.msg-row.own .msg-bubble {
  background: linear-gradient(135deg, #4f46e5 0%, #4338ca 100%);
  color: #ffffff;
  border-bottom-right-radius: 5px;
  box-shadow: 0 2px 8px rgba(79, 70, 229, 0.22);
}

.msg-row.own.grouped .msg-bubble {
  border-bottom-right-radius: 18px;
}

.msg-row.peer .msg-bubble {
  background: #ffffff;
  color: var(--ac-ink);
  border: 1px solid var(--ac-border);
  border-bottom-left-radius: 5px;
  box-shadow: var(--ac-shadow-sm);
}

.msg-row.peer.grouped .msg-bubble {
  border-bottom-left-radius: 18px;
}

.msg-row.peer .msg-bubble.typing-bubble {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 13px 16px;
  min-height: 36px;
}

.typing-dot {
  display: block;
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--ac-accent);
  opacity: 0.75;
  animation: ac-bounce-dot 1.1s ease-in-out infinite;
}

.typing-dot:nth-child(2) {
  animation-delay: 0.16s;
}

.typing-dot:nth-child(3) {
  animation-delay: 0.32s;
}

.chat-composer {
  background: var(--ac-surface);
  border-top: 1px solid var(--ac-border);
  flex-shrink: 0;
}

.reply-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 8px 12px 0;
  padding: 7px 10px;
  border-radius: 12px;
  background: var(--ac-surface-soft);
  border: 1px solid var(--ac-border);
  animation: ac-pop-in 0.16s ease-out both;
}

.reply-preview.preview-own {
  border-left: 3px solid var(--ac-accent);
}

.reply-preview.preview-peer {
  border-left: 3px solid var(--ac-emerald);
}

.reply-preview-body {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.reply-preview-author {
  font-size: 0.74rem;
  font-weight: 700;
}

.reply-preview.preview-own .reply-preview-author {
  color: var(--ac-accent);
}

.reply-preview.preview-peer .reply-preview-author {
  color: var(--ac-emerald-ink);
}

.reply-preview-text {
  font-size: 0.84rem;
  font-weight: 500;
  color: var(--ac-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.btn-reply-cancel {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: none;
  background: var(--ac-surface-muted);
  color: var(--ac-ink-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  flex-shrink: 0;
  cursor: pointer;
}

.btn-reply-cancel:hover {
  background: var(--ac-border);
  color: var(--ac-ink);
}

.chat-input-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px max(10px, env(safe-area-inset-bottom));
  background: var(--ac-surface);
}

.chat-input {
  flex: 1;
  min-width: 0;
  background: var(--ac-surface-muted);
  color: var(--ac-ink);
  border: 1.5px solid transparent;
  border-radius: var(--radius-pill);
  padding: 10px 16px;
  font-size: 16px;
  font-weight: 500;
  outline: none;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.chat-input::placeholder {
  color: var(--ac-ink-subtle);
}

.chat-input:focus {
  border-color: var(--ac-accent);
  background: var(--ac-surface);
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.14);
}

.chat-input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.chat-input::-webkit-search-decoration,
.chat-input::-webkit-search-cancel-button,
.chat-input::-webkit-search-results-button,
.chat-input::-webkit-search-results-decoration {
  -webkit-appearance: none;
  display: none;
}

.btn {
  border: none;
  border-radius: var(--radius-pill);
  padding: 8px 14px;
  min-height: 38px;
  font-family: var(--font-display);
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  white-space: nowrap;
  transition: transform 0.12s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.btn:hover:not(:disabled) {
  transform: translateY(-1px);
}

.btn:active:not(:disabled) {
  transform: scale(0.97);
}

.btn:disabled {
  cursor: not-allowed;
  transform: none;
}

.btn-lg {
  padding: 13px 24px;
  min-height: 50px;
  font-size: 1.02rem;
  width: 100%;
  box-shadow: 0 8px 20px -4px rgba(79, 70, 229, 0.4);
}

.btn-primary {
  background: var(--ac-accent);
  color: #ffffff;
}

.btn-primary:hover:not(:disabled) {
  background: var(--ac-accent-hover);
}

.btn-primary:disabled {
  background: #e2e8f0;
  color: #475569;
  box-shadow: none;
}

.btn-primary:disabled .spinner {
  border-color: rgba(71, 85, 105, 0.25);
  border-top-color: #475569;
}

.btn-secondary {
  background: #fef3c7;
  color: #92400e;
  border: 1px solid #fcd34d;
}

.btn-secondary:hover:not(:disabled) {
  background: #fde68a;
}

.btn-next,
.btn-send {
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 50%;
  flex-shrink: 0;
}

.next-label,
.send-label {
  display: none;
}

.spinner {
  width: 16px;
  height: 16px;
  border: 2.5px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: ac-spin 0.7s linear infinite;
}

@media (min-width: 520px) {
  .e2ee-prefix {
    display: inline;
  }

  .btn-next,
  .btn-send {
    width: auto;
    height: auto;
    padding: 10px 16px;
    border-radius: var(--radius-pill);
  }

  .next-label,
  .send-label {
    display: inline;
  }
}

@media (min-width: 768px) {
  .chat-page {
    padding: 1rem;
    justify-content: center;
    align-items: center;
  }

  .chat-shell {
    height: calc(100dvh - 2rem);
    max-width: 920px;
    border: 1px solid var(--ac-border);
    border-radius: var(--radius-xl);
    box-shadow: var(--ac-shadow-float);
  }

  .chat-header {
    padding: 14px 22px;
    gap: 12px;
  }

  .brand {
    font-size: 1.08rem;
  }

  .badge {
    font-size: 0.76rem;
    padding: 4px 10px;
  }

  .security-badge {
    font-size: 0.75rem;
    padding: 4px 11px;
  }

  .lobby {
    padding: 24px 16px;
  }

  .lobby-card {
    padding: 34px 28px 30px;
    border-radius: var(--radius-xl);
  }

  .lobby-mascot {
    width: 92px;
    height: 92px;
    margin-bottom: 18px;
  }

  .mascot-circle {
    width: 84px;
    height: 84px;
  }

  .message-list {
    padding: 20px;
    gap: 8px;
  }

  .msg-bubble {
    max-width: 66%;
    font-size: 0.95rem;
  }

  .chat-input-bar {
    padding: 12px 18px;
    gap: 10px;
  }

  .chat-input {
    font-size: 0.95rem;
    padding: 10px 18px;
  }
}
</style>
