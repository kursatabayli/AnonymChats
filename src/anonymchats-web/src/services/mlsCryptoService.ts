import init, { DecryptedKind, MlsClient } from '../wasm/mls_wasm.js';
import wasmUrl from '../wasm/mls_wasm_bg.wasm?url';

export enum MlsFrameKind {
  Application = 0,
  Commit = 1,
  Proposal = 2,
}

export interface MlsDecryptedFrame {
  kind: MlsFrameKind;
  payload: Uint8Array;
}

export class MlsCryptoService {
  private wasmInitPromise: Promise<void> | null = null;
  private client: MlsClient | null = null;
  private _isGroupReady = false;

  public get isGroupReady(): boolean {
    return this._isGroupReady;
  }

  public async prepareNewSession(identity: string): Promise<Uint8Array> {
    if (!identity || !identity.trim()) {
      throw new Error('Identity cannot be empty.');
    }

    await this.ensureWasmInitialized();

    if (this.client) {
      this.client.free();
      this.client = null;
    }

    this.client = new MlsClient(identity);
    this._isGroupReady = false;
    return this.client.create_key_package();
  }

  public createGroupAndWelcome(peerKeyPackage: Uint8Array): Uint8Array {
    if (peerKeyPackage.length === 0) {
      throw new Error('Peer KeyPackage cannot be empty.');
    }

    const client = this.ensureClient();
    const welcome = client.create_group_and_welcome(peerKeyPackage);
    this._isGroupReady = true;
    return welcome;
  }

  public joinFromWelcome(welcomeBytes: Uint8Array): void {
    const client = this.ensureClient();
    client.join_from_welcome(welcomeBytes);
    this._isGroupReady = true;
  }

  public encrypt(plaintext: Uint8Array): Uint8Array {
    if (!this._isGroupReady) {
      throw new Error('MLS session is not ready.');
    }

    return this.ensureClient().encrypt_message(plaintext);
  }

  public decrypt(ciphertext: Uint8Array): MlsDecryptedFrame {
    if (!this._isGroupReady) {
      throw new Error('MLS session is not ready.');
    }

    const decrypted = this.ensureClient().decrypt_message(ciphertext);
    try {
      const payload = new Uint8Array(decrypted.payload);
      if (payload.length === 0 && decrypted.kind === DecryptedKind.Application) {
        return { kind: MlsFrameKind.Application, payload };
      }

      const kind = decrypted.kind as number as MlsFrameKind;
      return { kind, payload };
    } finally {
      decrypted.free();
    }
  }

  public resetGroup(): void {
    this._isGroupReady = false;
    if (this.client) {
      this.client.reset_group();
    }
  }

  public getSecurityCode(): string | null {
    if (!this._isGroupReady || !this.client) {
      return null;
    }

    try {
      return this.client.get_security_code();
    } catch {
      return null;
    }
  }

  private async ensureWasmInitialized(): Promise<void> {
    if (!this.wasmInitPromise) {
      this.wasmInitPromise = init({ module_or_path: wasmUrl }).then(() => undefined);
    }
    await this.wasmInitPromise;
  }

  private ensureClient(): MlsClient {
    if (!this.client) {
      throw new Error('MLS client is not initialized.');
    }
    return this.client;
  }
}
