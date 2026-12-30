# AnonymChats

Anonymous, ephemeral 1:1 random chat with browser-side end-to-end encryption powered by **OpenMLS (RFC 9420)** compiled to WebAssembly.

No accounts, no persistent chat history, and no plaintext ever leaves the browser — the server acts strictly as a blind relay for encrypted payloads.

## Architecture

```text
src/
├── mls_wasm/          # Rust + OpenMLS (RFC 9420) compiled to WebAssembly
├── AnonymChats.Shared/# Shared SignalR hub contracts and models (.NET)
├── AnonymChats.Api/   # ASP.NET Core SignalR + MessagePack matchmaking & blind relay
└── anonymchats-web/   # Vue 3 + Vite + TypeScript + Tailwind CSS v4 frontend
```

### Security Model

- **Protocol:** MLS 1.0 (RFC 9420) using `MLS_128_DHKEMX25519_AES128GCM_SHA256_Ed25519` (X25519 KEM, AES-128-GCM, SHA-256, Ed25519).
- **Ephemeral Identities:** Each matchmaking attempt generates a fresh Ed25519 signing keypair, `KeyPackage`, and in-memory OpenMLS state inside the browser. Nothing is written to `localStorage` or disk.
- **1:1 Group Enforcement:** Both handshake (`Welcome`) and subsequent MLS commits/proposals strictly enforce a 2-party group and reject membership additions, removals, PSK changes, and external join proposals.
- **Verification Code (MITM Detection):** Both peers derive a 64-bit verification code from the RFC 9420 `epoch_authenticator` (`XXXX-XXXX-XXXX-XXXX`) to detect active relay tampering.
- **Blind Relay Server:** The ASP.NET Core SignalR backend matches peers, exchanges public `KeyPackage`s, and forwards opaque MessagePack binary frames without ever seeing private keys or plaintext.

## Prerequisites

- [.NET 11 SDK](https://dotnet.microsoft.com/)
- [Node.js 20+](https://nodejs.org/)
- [Rust + `wasm-pack`](https://github.com/wasm-bindgen/wasm-pack) *(only required when modifying `src/mls_wasm`)*

## Local Development

### 1. Run the API

```bash
dotnet run --project src/AnonymChats.Api
```

By default, the API listens on `http://localhost:10000` and allows CORS from `http://localhost:10001` in `Development` (see `src/AnonymChats.Api/appsettings.Development.json`).

### 2. Run the Web Client

```bash
cd src/anonymchats-web
cp .env.example .env
npm install
npm run dev
```

The web client runs on `http://localhost:10001` and connects to `VITE_API_BASE_URL` (default: `http://localhost:10000/`).

### 3. Rebuild the Rust MLS WebAssembly Module *(optional)*

```bash
cd src/mls_wasm
RUSTFLAGS="--remap-path-prefix=$HOME=/src" wasm-pack build --target web --release
cp pkg/mls_wasm.js pkg/mls_wasm_bg.wasm pkg/mls_wasm.d.ts ../anonymchats-web/src/wasm/
```

## Production Configuration

### API (`src/AnonymChats.Api`)

Configure allowed frontend origins via environment variables:

```bash
# Comma-separated origins
CORS_ALLOWED_ORIGINS="https://your-domain.com,https://www.your-domain.com"
```

Or using standard ASP.NET Core array binding (`Cors__AllowedOrigins__0`, `Cors__AllowedOrigins__1`, ...).

Docker build:

```bash
docker build -f src/AnonymChats.Api/Dockerfile -t anonymchats-api .
docker run -p 17842:17842 -e CORS_ALLOWED_ORIGINS="https://your-domain.com" anonymchats-api
```

### Web (`src/anonymchats-web`)

Set `VITE_API_BASE_URL` in your build environment (e.g., Cloudflare Pages) and build:

```bash
cd src/anonymchats-web
npm ci
npm run build
```

Deploy the resulting `dist/` directory.
