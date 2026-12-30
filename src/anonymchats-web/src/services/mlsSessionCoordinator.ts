import type { MessageReply, PeerInfo } from '../types/chat';
import { MlsCryptoService, MlsFrameKind } from './mlsCryptoService';

export enum PayloadOutcome {
  Ignored = 'ignored',
  JoinedGroup = 'joined_group',
  EpochAdvanced = 'epoch_advanced',
  TextMessage = 'text_message',
}

export interface ProcessedPayload {
  outcome: PayloadOutcome;
  text?: string | null;
  securityCode?: string | null;
  reply?: MessageReply | null;
}

const PACKET_TYPE_WELCOME = 0x01;
const PACKET_TYPE_MESSAGE = 0x02;
const REPLY_ENVELOPE_MARKER = 0x1e;
const MAX_REPLY_PREVIEW_LENGTH = 180;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export class MlsSessionCoordinator {
  private readonly crypto: MlsCryptoService;
  private localKeyPackage: Uint8Array | null = null;

  public constructor(crypto: MlsCryptoService) {
    this.crypto = crypto;
  }

  public get isGroupReady(): boolean {
    return this.crypto.isGroupReady;
  }

  public async prepareNewSession(): Promise<Uint8Array> {
    const identity = crypto.randomUUID().replace(/-/g, '');
    this.localKeyPackage = await this.crypto.prepareNewSession(identity);
    return this.localKeyPackage;
  }

  public findRemotePeer(peers: readonly PeerInfo[]): PeerInfo | null {
    if (!this.localKeyPackage) {
      return null;
    }

    let skippedSelf = false;
    for (const candidate of peers) {
      if (!skippedSelf && bytesEqual(candidate.publicKey, this.localKeyPackage)) {
        skippedSelf = true;
        continue;
      }
      return candidate;
    }

    return null;
  }

  public tryInitializeAsLeader(
    peers: readonly PeerInfo[],
  ): { framedWelcome: Uint8Array; securityCode: string | null } | null {
    if (!this.localKeyPackage || peers.length !== 2) {
      return null;
    }

    const localSpan = this.localKeyPackage;
    let selfPeer: PeerInfo | null = null;
    let remotePeer: PeerInfo | null = null;

    for (const candidate of peers) {
      if (!selfPeer && bytesEqual(candidate.publicKey, localSpan)) {
        selfPeer = candidate;
      } else {
        remotePeer = candidate;
      }
    }

    this.localKeyPackage = null;

    if (!selfPeer || !remotePeer) {
      return null;
    }

    // Smaller PeerId initiates the MLS handshake (matches .NET Guid.CompareTo)
    if (compareDotNetGuids(selfPeer.peerId, remotePeer.peerId) >= 0) {
      return null;
    }

    const welcomeBytes = this.crypto.createGroupAndWelcome(remotePeer.publicKey);
    return {
      framedWelcome: framePacket(PACKET_TYPE_WELCOME, welcomeBytes),
      securityCode: this.crypto.getSecurityCode(),
    };
  }

  public encryptText(text: string, reply?: MessageReply | null): Uint8Array {
    let plaintext: Uint8Array;

    if (!reply && text.length > 0 && text.charCodeAt(0) !== REPLY_ENVELOPE_MARKER) {
      plaintext = textEncoder.encode(text);
    } else if (reply) {
      const trimmedReply = reply.text.trim();
      const preview =
        trimmedReply.length > MAX_REPLY_PREVIEW_LENGTH
          ? `${trimmedReply.slice(0, MAX_REPLY_PREVIEW_LENGTH)}…`
          : trimmedReply;

      const replyBytes = textEncoder.encode(preview);
      const textBytes = textEncoder.encode(text);

      plaintext = new Uint8Array(6 + replyBytes.length + textBytes.length);
      plaintext[0] = REPLY_ENVELOPE_MARKER;
      plaintext[1] = reply.isOwn ? 1 : 0;
      new DataView(plaintext.buffer).setInt32(2, replyBytes.length, false);
      plaintext.set(replyBytes, 6);
      plaintext.set(textBytes, 6 + replyBytes.length);
    } else {
      const textBytes = textEncoder.encode(text);
      plaintext = new Uint8Array(6 + textBytes.length);
      plaintext[0] = REPLY_ENVELOPE_MARKER;
      plaintext[1] = 0;
      new DataView(plaintext.buffer).setInt32(2, 0, false);
      plaintext.set(textBytes, 6);
    }

    const ciphertext = this.crypto.encrypt(plaintext);
    return framePacket(PACKET_TYPE_MESSAGE, ciphertext);
  }

  public processIncoming(payload: Uint8Array): ProcessedPayload {
    if (payload.length <= 1) {
      return { outcome: PayloadOutcome.Ignored };
    }

    const packetType = payload[0];
    const body = payload.subarray(1);

    if (packetType === PACKET_TYPE_WELCOME && !this.crypto.isGroupReady) {
      try {
        this.crypto.joinFromWelcome(body);
        return {
          outcome: PayloadOutcome.JoinedGroup,
          securityCode: this.crypto.getSecurityCode(),
        };
      } catch (err) {
        console.error('[MLS WELCOME ERROR]', err);
        return { outcome: PayloadOutcome.Ignored };
      }
    }

    if (packetType === PACKET_TYPE_MESSAGE && this.crypto.isGroupReady) {
      try {
        const frame = this.crypto.decrypt(body);
        switch (frame.kind) {
          case MlsFrameKind.Application:
            return decodeApplicationPayload(frame.payload);
          case MlsFrameKind.Commit:
            return {
              outcome: PayloadOutcome.EpochAdvanced,
              securityCode: this.crypto.getSecurityCode(),
            };
          default:
            return { outcome: PayloadOutcome.Ignored };
        }
      } catch (err) {
        console.error('[MLS DECRYPT ERROR]', err);
        return { outcome: PayloadOutcome.Ignored };
      }
    }

    return { outcome: PayloadOutcome.Ignored };
  }

  public reset(): void {
    this.localKeyPackage = null;
    this.crypto.resetGroup();
  }
}

function decodeApplicationPayload(payload: Uint8Array): ProcessedPayload {
  if (payload.length >= 6 && payload[0] === REPLY_ENVELOPE_MARKER) {
    const replyToSelf = payload[1] !== 0;
    const replyLen = new DataView(payload.buffer, payload.byteOffset, payload.byteLength).getInt32(2, false);

    if (replyLen === 0) {
      return {
        outcome: PayloadOutcome.TextMessage,
        text: textDecoder.decode(payload.subarray(6)),
      };
    }

    if (replyLen > 0 && 6 + replyLen <= payload.length) {
      const replyText = textDecoder.decode(payload.subarray(6, 6 + replyLen));
      const text = textDecoder.decode(payload.subarray(6 + replyLen));
      return {
        outcome: PayloadOutcome.TextMessage,
        text,
        reply: {
          text: replyText,
          isOwn: !replyToSelf,
        },
      };
    }
  }

  return {
    outcome: PayloadOutcome.TextMessage,
    text: textDecoder.decode(payload),
  };
}

function framePacket(packetType: number, data: Uint8Array): Uint8Array {
  const framed = new Uint8Array(1 + data.length);
  framed[0] = packetType;
  framed.set(data, 1);
  return framed;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

function compareDotNetGuids(a: string, b: string): number {
  const ha = a.replace(/-/g, '').toLowerCase();
  const hb = b.replace(/-/g, '').toLowerCase();

  if (ha.length !== 32 || hb.length !== 32) {
    return ha.localeCompare(hb);
  }

  const aInt = Number.parseInt(ha.slice(0, 8), 16) | 0;
  const bInt = Number.parseInt(hb.slice(0, 8), 16) | 0;
  if (aInt !== bInt) return aInt < bInt ? -1 : 1;

  const aShort1 = (Number.parseInt(ha.slice(8, 12), 16) << 16) >> 16;
  const bShort1 = (Number.parseInt(hb.slice(8, 12), 16) << 16) >> 16;
  if (aShort1 !== bShort1) return aShort1 < bShort1 ? -1 : 1;

  const aShort2 = (Number.parseInt(ha.slice(12, 16), 16) << 16) >> 16;
  const bShort2 = (Number.parseInt(hb.slice(12, 16), 16) << 16) >> 16;
  if (aShort2 !== bShort2) return aShort2 < bShort2 ? -1 : 1;

  const tailA = ha.slice(16);
  const tailB = hb.slice(16);
  return tailA < tailB ? -1 : tailA > tailB ? 1 : 0;
}
