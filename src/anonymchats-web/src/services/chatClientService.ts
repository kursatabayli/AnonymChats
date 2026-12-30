import { HubConnection, HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import { MessagePackHubProtocol } from '@microsoft/signalr-protocol-msgpack';
import { reactive, readonly } from 'vue';
import {
  type ChatMessage,
  type ConnectionStatus,
  type MessageReply,
  type PeerInfo,
  RoomCloseReason,
} from '../types/chat';
import { MlsCryptoService } from './mlsCryptoService';
import { MlsSessionCoordinator, PayloadOutcome } from './mlsSessionCoordinator';

const DEFAULT_GROUP_SIZE = 2;
const HANDSHAKE_TIMEOUT_MS = 10_000;

interface ChatState {
  connectionState: ConnectionStatus;
  onlineCount: number;
  currentRoomId: string | null;
  isWaiting: boolean;
  isInRoom: boolean;
  isEncryptionReady: boolean;
  isPeerTyping: boolean;
  securityCode: string | null;
  peers: PeerInfo[];
  remotePeer: PeerInfo | null;
  messages: ChatMessage[];
}

export class ChatClientService {
  private readonly connection: HubConnection;
  private readonly mls: MlsSessionCoordinator;
  private readonly _state = reactive<ChatState>({
    connectionState: 'disconnected',
    onlineCount: 0,
    currentRoomId: null,
    isWaiting: false,
    isInRoom: false,
    isEncryptionReady: false,
    isPeerTyping: false,
    securityCode: null,
    peers: [],
    remotePeer: null,
    messages: [],
  });

  private handshakeTimer: ReturnType<typeof setTimeout> | null = null;
  private isIntentionalDisconnect = false;
  private isLocalTyping = false;

  public readonly state = readonly(this._state);

  public constructor(hubUrl: string, cryptoService = new MlsCryptoService()) {
    this.mls = new MlsSessionCoordinator(cryptoService);

    this.connection = new HubConnectionBuilder()
      .withUrl(hubUrl)
      .withHubProtocol(new MessagePackHubProtocol())
      .withAutomaticReconnect()
      .build();

    this.registerHandlers();
  }

  public async connect(): Promise<void> {
    if (this.connection.state !== HubConnectionState.Disconnected) {
      this.syncConnectionState();
      return;
    }

    this.isIntentionalDisconnect = false;
    this.clearState();
    this._state.connectionState = 'connecting';

    try {
      await this.connection.start();
    } finally {
      this.syncConnectionState();
    }
  }

  public async joinQueue(): Promise<void> {
    this.isLocalTyping = false;
    this._state.isWaiting = true;
    this._state.isPeerTyping = false;
    this._state.isEncryptionReady = false;
    this._state.securityCode = null;
    this._state.remotePeer = null;
    this._state.peers = [];
    this._state.messages = [];

    const keyPackage = await this.mls.prepareNewSession();
    await this.connection.invoke('JoinQueue', keyPackage);
  }

  public async setTyping(isTyping: boolean): Promise<void> {
    if (!this._state.isInRoom || !this._state.isEncryptionReady || this.isLocalTyping === isTyping) {
      return;
    }

    this.isLocalTyping = isTyping;
    try {
      await this.connection.invoke('SetTyping', isTyping);
    } catch {
      // Ignore if connection is not ready
    }
  }

  public async sendText(text: string, reply?: MessageReply | null): Promise<void> {
    if (!text.trim() || !this._state.isInRoom || !this._state.isEncryptionReady) {
      return;
    }

    this.isLocalTyping = false;
    const framedPayload = this.mls.encryptText(text, reply);
    await this.connection.invoke('SendPayload', framedPayload);

    this.pushMessage(null, text, true, false, reply);
  }

  public async leaveRoom(): Promise<void> {
    if (!this._state.isInRoom) {
      return;
    }

    this.isLocalTyping = false;
    await this.connection.invoke('LeaveRoom');
    this.resetRoomState('You left the chat.');
  }

  public async disconnect(): Promise<void> {
    this.isIntentionalDisconnect = true;
    this.isLocalTyping = false;
    this.cancelHandshakeTimeout();
    this.mls.reset();
    this.clearState();
    this._state.onlineCount = 0;

    if (this.connection.state !== HubConnectionState.Disconnected) {
      await this.connection.stop();
    }
    this.syncConnectionState();
  }

  private registerHandlers(): void {
    this.connection.on('OnMatched', (roomId: string, rawPeers: unknown[]) => {
      void this.handleMatched(roomId, rawPeers);
    });

    this.connection.on('ReceivePayload', (senderPeerId: string, rawPayload: unknown) => {
      this.handlePayloadReceived(senderPeerId, toUint8Array(rawPayload));
    });

    this.connection.on('OnPeerTyping', (isTyping: boolean) => {
      if (this._state.isInRoom && this._state.isPeerTyping !== isTyping) {
        this._state.isPeerTyping = isTyping;
      }
    });

    this.connection.on('OnOnlineCountUpdated', (count: number) => {
      if (typeof count === 'number' && count >= 0) {
        this._state.onlineCount = count;
      }
    });

    this.connection.on('OnRoomClosed', (rawReason: unknown) => {
      if (!this._state.isInRoom && !this._state.isWaiting) {
        return;
      }

      const reason = normalizeCloseReason(rawReason);
      let message: string;
      switch (reason) {
        case RoomCloseReason.PeerLeft:
          message = 'Stranger left the chat.';
          break;
        case RoomCloseReason.HandshakeTimeout:
          message = 'Encryption handshake timed out.';
          break;
        case RoomCloseReason.PeerDisconnectedBeforeHandshake:
          message = 'Stranger disconnected before the chat started.';
          break;
        default:
          message = 'Room closed.';
          break;
      }

      this.resetRoomState(message);
    });

    this.connection.onreconnecting(() => {
      this._state.connectionState = 'reconnecting';
    });

    this.connection.onreconnected(() => {
      this.syncConnectionState();
      this.resetRoomState('Reconnected. You can start a new match.');
    });

    this.connection.onclose(() => {
      this._state.onlineCount = 0;
      this.syncConnectionState();
      if (!this.isIntentionalDisconnect) {
        this.resetRoomState('Disconnected from server.');
      }
    });
  }

  private async handleMatched(roomId: string, rawPeers: unknown[]): Promise<void> {
    try {
      const peers = (rawPeers ?? []).map(normalizePeerInfo);

      if (peers.length !== DEFAULT_GROUP_SIZE) {
        await this.tryLeaveRoomSilent();
        this.resetRoomState('Unexpected room size detected. Disconnected for security.');
        return;
      }

      const remotePeer = this.mls.findRemotePeer(peers);

      this._state.isWaiting = false;
      this._state.isPeerTyping = false;
      this._state.currentRoomId = roomId;
      this._state.isInRoom = true;
      this._state.isEncryptionReady = false;
      this._state.securityCode = null;
      this._state.peers = peers;
      this._state.remotePeer = remotePeer;
      this._state.messages = [];
      this.pushMessage(null, 'Matched! Setting up end-to-end encryption...', false, true);

      const leaderResult = this.mls.tryInitializeAsLeader(peers);
      if (!leaderResult) {
        this.startHandshakeTimeout(roomId);
        return;
      }

      await this.connection.invoke('SendPayload', leaderResult.framedWelcome);

      this._state.isEncryptionReady = this.mls.isGroupReady;
      this._state.securityCode = leaderResult.securityCode;
      this.pushMessage(null, 'End-to-end encryption is active.', false, true);
    } catch (err) {
      console.error('[HANDLE MATCHED ERROR]', err);
      await this.tryLeaveRoomSilent();
      this.resetRoomState('Encryption handshake failed. Please try again.');
    }
  }

  private handlePayloadReceived(senderPeerId: string, payload: Uint8Array): void {
    const result = this.mls.processIncoming(payload);
    switch (result.outcome) {
      case PayloadOutcome.JoinedGroup:
        this.cancelHandshakeTimeout();
        this._state.isEncryptionReady = this.mls.isGroupReady;
        this._state.securityCode = result.securityCode ?? null;
        this.pushMessage(null, 'End-to-end encryption is active.', false, true);
        break;

      case PayloadOutcome.EpochAdvanced:
        this._state.securityCode = result.securityCode ?? null;
        break;

      case PayloadOutcome.TextMessage:
        if (result.text !== undefined && result.text !== null) {
          this._state.isPeerTyping = false;
          this.pushMessage(senderPeerId, result.text, false, false, result.reply ?? null);
        }
        break;
    }
  }

  private startHandshakeTimeout(expectedRoomId: string): void {
    this.cancelHandshakeTimeout();
    this.handshakeTimer = setTimeout(() => {
      void (async () => {
        if (this._state.currentRoomId !== expectedRoomId || this.mls.isGroupReady) {
          return;
        }
        await this.tryLeaveRoomSilent();
        this.resetRoomState('Encryption handshake timed out. You can try matching again.');
      })();
    }, HANDSHAKE_TIMEOUT_MS);
  }

  private cancelHandshakeTimeout(): void {
    if (this.handshakeTimer !== null) {
      clearTimeout(this.handshakeTimer);
      this.handshakeTimer = null;
    }
  }

  private async tryLeaveRoomSilent(): Promise<void> {
    try {
      await this.connection.invoke('LeaveRoom');
    } catch {
      // Connection may already be closed
    }
  }

  private resetRoomState(systemMessage: string): void {
    this.isLocalTyping = false;
    this.cancelHandshakeTimeout();
    this.mls.reset();
    this._state.isWaiting = false;
    this._state.isPeerTyping = false;
    this._state.currentRoomId = null;
    this._state.isInRoom = false;
    this._state.isEncryptionReady = false;
    this._state.securityCode = null;
    this._state.remotePeer = null;
    this._state.peers = [];
    this.pushMessage(null, systemMessage, false, true);
  }

  private clearState(): void {
    this._state.isWaiting = false;
    this._state.isPeerTyping = false;
    this._state.currentRoomId = null;
    this._state.isInRoom = false;
    this._state.isEncryptionReady = false;
    this._state.securityCode = null;
    this._state.remotePeer = null;
    this._state.peers = [];
    this._state.messages = [];
  }

  private pushMessage(
    senderPeerId: string | null,
    text: string,
    isOwn: boolean,
    isSystem: boolean,
    reply: MessageReply | null = null,
  ): void {
    this._state.messages.push({
      id: crypto.randomUUID(),
      senderPeerId,
      text,
      isOwn,
      isSystem,
      timestamp: new Date(),
      reply,
    });
  }

  private syncConnectionState(): void {
    switch (this.connection.state) {
      case HubConnectionState.Connected:
        this._state.connectionState = 'connected';
        break;
      case HubConnectionState.Connecting:
        this._state.connectionState = 'connecting';
        break;
      case HubConnectionState.Reconnecting:
        this._state.connectionState = 'reconnecting';
        break;
      default:
        this._state.connectionState = 'disconnected';
        break;
    }
  }
}

function normalizePeerInfo(raw: unknown): PeerInfo {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const peerId = String(obj.peerId ?? obj.PeerId ?? '');
  const countryCode = String(obj.countryCode ?? obj.CountryCode ?? 'XX');
  const publicKey = toUint8Array(obj.publicKey ?? obj.PublicKey);
  return { peerId, countryCode, publicKey };
}

function toUint8Array(raw: unknown): Uint8Array {
  if (raw instanceof Uint8Array) {
    return raw;
  }
  if (raw instanceof ArrayBuffer) {
    return new Uint8Array(raw);
  }
  if (ArrayBuffer.isView(raw)) {
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  if (Array.isArray(raw)) {
    return Uint8Array.from(raw as number[]);
  }
  if (typeof raw === 'string') {
    const binary = atob(raw);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(0);
}

function normalizeCloseReason(raw: unknown): RoomCloseReason {
  if (typeof raw === 'number' && raw in RoomCloseReason) {
    return raw as RoomCloseReason;
  }
  if (typeof raw === 'string') {
    switch (raw) {
      case 'PeerLeft':
        return RoomCloseReason.PeerLeft;
      case 'HandshakeTimeout':
        return RoomCloseReason.HandshakeTimeout;
      case 'PeerDisconnectedBeforeHandshake':
        return RoomCloseReason.PeerDisconnectedBeforeHandshake;
    }
  }
  return RoomCloseReason.Unknown;
}
