/* tslint:disable */
/* eslint-disable */

export enum DecryptedKind {
    Application = 0,
    Commit = 1,
    Proposal = 2,
}

export class DecryptedMessage {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    readonly kind: DecryptedKind;
    readonly payload: Uint8Array;
}

export class MlsClient {
    free(): void;
    [Symbol.dispose](): void;
    create_group_and_welcome(peer_key_package: Uint8Array | number[]): Uint8Array;
    create_key_package(): Uint8Array;
    decrypt_message(ciphertext: Uint8Array | number[]): DecryptedMessage;
    encrypt_message(plaintext: Uint8Array | number[]): Uint8Array;
    get_security_code(): string;
    join_from_welcome(welcome_bytes: Uint8Array | number[]): void;
    constructor(identity: string);
    reset_group(): void;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_decryptedmessage_free: (a: number, b: number) => void;
    readonly __wbg_mlsclient_free: (a: number, b: number) => void;
    readonly decryptedmessage_kind: (a: number) => number;
    readonly decryptedmessage_payload: (a: number) => [number, number];
    readonly mlsclient_create_group_and_welcome: (a: number, b: number, c: number) => [number, number, number, number];
    readonly mlsclient_create_key_package: (a: number) => [number, number, number, number];
    readonly mlsclient_decrypt_message: (a: number, b: number, c: number) => [number, number, number];
    readonly mlsclient_encrypt_message: (a: number, b: number, c: number) => [number, number, number, number];
    readonly mlsclient_get_security_code: (a: number) => [number, number, number, number];
    readonly mlsclient_join_from_welcome: (a: number, b: number, c: number) => [number, number];
    readonly mlsclient_new: (a: number, b: number) => [number, number, number];
    readonly mlsclient_reset_group: (a: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
