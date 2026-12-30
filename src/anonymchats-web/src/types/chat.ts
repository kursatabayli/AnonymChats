export enum RoomCloseReason {
  Unknown = 0,
  PeerLeft = 1,
  HandshakeTimeout = 2,
  PeerDisconnectedBeforeHandshake = 3,
}

export interface PeerInfo {
  peerId: string;
  countryCode: string;
  publicKey: Uint8Array;
}

export interface MessageReply {
  text: string;
  isOwn: boolean;
}

export interface ChatMessage {
  id: string;
  senderPeerId: string | null;
  text: string;
  isOwn: boolean;
  isSystem: boolean;
  timestamp: Date;
  reply?: MessageReply | null;
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
