<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BrandMark from '../components/BrandMark.vue';
</script>

<template>
  <div class="home-page">
    <div class="ambient-glow" aria-hidden="true">
      <span class="glow glow-indigo"></span>
      <span class="glow glow-emerald"></span>
    </div>

    <header class="home-header">
      <RouterLink to="/" class="brand-link">
        <BrandMark variant="icon" :size="36" />
        <span class="brand-name">AnonymChats</span>
      </RouterLink>

      <RouterLink to="/chat" class="nav-cta">
        <span>Start chatting</span>
        <span aria-hidden="true">→</span>
      </RouterLink>
    </header>

    <main class="home-main">
      <section class="hero">
        <div class="hero-copy">
          <h1 class="hero-title">
            Random chats.<br />
            Zero <span class="accent-word">footprint.</span>
          </h1>

          <p class="hero-desc">
            One click pairs you with someone new. Every message is end-to-end encrypted right in your
            browser with <strong>OpenMLS (RFC 9420)</strong>. No accounts, no logs, no tracking.
          </p>

          <div class="hero-actions">
            <RouterLink to="/chat" class="btn-hero-cta">
              <span>Start a chat</span>
              <span aria-hidden="true">→</span>
            </RouterLink>
            <span class="hero-note">Free · No signup required</span>
          </div>
        </div>

        <div class="hero-visual">
          <div class="mock-card">
            <div class="mock-header">
              <div class="mock-peer">
                <span class="mock-dot"></span>
                <span class="mock-country">🇩🇪 Germany</span>
              </div>
              <span class="mock-e2ee">🔒 E2EE · 8C4F</span>
            </div>

            <div class="mock-messages">
              <div class="mock-row peer">
                <div class="mock-bubble peer-bubble">Hey! Where are you writing from?</div>
              </div>
              <div class="mock-row own">
                <div class="mock-bubble own-bubble">Istanbul. Late night coffee break ☕</div>
              </div>
              <div class="mock-row peer">
                <div class="mock-bubble peer-bubble">Nice, greetings from Berlin!</div>
              </div>
            </div>

            <div class="mock-input-bar" aria-hidden="true">
              <span class="mock-input-placeholder">Type an encrypted message...</span>
              <span class="mock-send-pill">Send</span>
            </div>
          </div>
        </div>
      </section>

      <section class="features-section" aria-label="Highlights">
        <article class="feature-card">
          <div class="feature-icon icon-emerald" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
              <rect x="4" y="11" width="16" height="10" rx="3" stroke="currentColor" stroke-width="2" />
              <path d="M8 11V7C8 4.79 9.79 3 12 3C14.21 3 16 4.79 16 7V11" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
          </div>
          <h2>Browser-side E2EE</h2>
          <p>
            OpenMLS (RFC 9420) negotiates keys directly between peers. The server only relays
            encrypted payloads.
          </p>
        </article>

        <article class="feature-card">
          <div class="feature-icon icon-indigo" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
              <path d="M12 3V12L16 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2" />
            </svg>
          </div>
          <h2>Ephemeral by design</h2>
          <p>
            No profiles, no email, no saved history. Close the tab and the entire session disappears.
          </p>
        </article>

        <article class="feature-card">
          <div class="feature-icon icon-amber" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
              <path d="M5 5L14 12L5 19V5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
              <path d="M19 5V19" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            </svg>
          </div>
          <h2>Instant skip</h2>
          <p>Keep conversations effortless. Ready to meet someone else? Hit Next anytime.</p>
        </article>
      </section>
    </main>

    <footer class="home-footer">
      <div class="footer-brand">
        <BrandMark variant="icon" :size="20" />
        <strong>AnonymChats</strong>
        <span class="footer-sep">·</span>
        <span>OpenMLS (RFC 9420)</span>
      </div>
      <RouterLink to="/chat" class="footer-link">Open chat →</RouterLink>
    </footer>
  </div>
</template>

<style scoped>
.home-page {
  position: relative;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
}

.ambient-glow {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
}

.glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.45;
}

.glow-indigo {
  width: 420px;
  height: 420px;
  background: #c7d2fe;
  top: -140px;
  left: -100px;
}

.glow-emerald {
  width: 360px;
  height: 360px;
  background: #a7f3d0;
  bottom: -120px;
  right: -80px;
}

.home-header {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 20px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.brand-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  transition: transform 0.15s ease;
}

.brand-link:hover {
  transform: translateY(-1px);
}

.brand-name {
  font-family: var(--font-display);
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--ac-ink);
  letter-spacing: -0.02em;
}

.nav-cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 0.92rem;
  background: var(--ac-ink);
  color: #ffffff;
  border-radius: var(--radius-pill);
  padding: 10px 18px;
  white-space: nowrap;
  box-shadow: var(--ac-shadow-sm);
  transition: transform 0.12s ease, background-color 0.15s ease;
}

.nav-cta:hover {
  background: #1e293b;
  transform: translateY(-1px);
}

.nav-cta:active {
  transform: translateY(1px);
}

.home-main {
  position: relative;
  z-index: 2;
  flex: 1;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 24px 24px 48px;
  display: flex;
  flex-direction: column;
  gap: 56px;
}

.hero {
  display: grid;
  grid-template-columns: 1fr;
  gap: 40px;
  align-items: center;
  padding-top: 8px;
}

.hero-copy {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 18px;
}

.hero-title {
  margin: 0;
  font-size: clamp(2.35rem, 5.2vw, 3.65rem);
  line-height: 1.06;
  font-weight: 700;
  color: var(--ac-ink);
}

.accent-word {
  color: var(--ac-accent);
}

.hero-desc {
  margin: 0;
  max-width: 46ch;
  font-size: 1.05rem;
  line-height: 1.65;
  color: var(--ac-ink-muted);
  font-weight: 500;
}

.hero-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
}

.btn-hero-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-decoration: none;
  background: var(--ac-accent);
  color: #ffffff;
  font-family: var(--font-display);
  font-size: 1.06rem;
  font-weight: 600;
  padding: 14px 28px;
  border-radius: var(--radius-pill);
  box-shadow: 0 10px 24px -6px rgba(79, 70, 229, 0.45);
  transition: transform 0.12s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.btn-hero-cta:hover {
  background: var(--ac-accent-hover);
  transform: translateY(-2px);
  box-shadow: 0 14px 28px -6px rgba(79, 70, 229, 0.5);
}

.btn-hero-cta:active {
  transform: translateY(1px);
}

.hero-note {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--ac-ink-subtle);
}

.hero-visual {
  display: flex;
  justify-content: center;
}

.mock-card {
  width: 100%;
  max-width: 410px;
  background: var(--ac-surface);
  border: 1px solid var(--ac-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--ac-shadow-float);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mock-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ac-border);
}

.mock-peer {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mock-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--ac-emerald);
  box-shadow: 0 0 0 3px var(--ac-emerald-soft);
}

.mock-country {
  font-size: 0.78rem;
  font-weight: 600;
  background: var(--ac-accent-soft);
  color: var(--ac-accent-ink);
  padding: 4px 10px;
  border-radius: var(--radius-pill);
}

.mock-e2ee {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 600;
  background: var(--ac-emerald-soft);
  color: var(--ac-emerald-ink);
  border: 1px solid rgba(16, 185, 129, 0.3);
  padding: 4px 10px;
  border-radius: var(--radius-pill);
}

.mock-messages {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 0;
}

.mock-row {
  display: flex;
}

.mock-row.peer {
  justify-content: flex-start;
}

.mock-row.own {
  justify-content: flex-end;
}

.mock-bubble {
  max-width: 82%;
  padding: 9px 14px;
  border-radius: 18px;
  font-size: 0.9rem;
  font-weight: 500;
  line-height: 1.42;
}

.peer-bubble {
  background: var(--ac-surface-muted);
  color: var(--ac-ink);
  border-bottom-left-radius: 5px;
}

.own-bubble {
  background: linear-gradient(135deg, #4f46e5 0%, #4338ca 100%);
  color: #ffffff;
  border-bottom-right-radius: 5px;
}

.mock-input-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: var(--ac-surface-soft);
  border: 1px solid var(--ac-border);
  border-radius: var(--radius-pill);
  padding: 6px 6px 6px 14px;
}

.mock-input-placeholder {
  font-size: 0.82rem;
  color: var(--ac-ink-subtle);
  font-weight: 500;
}

.mock-send-pill {
  background: var(--ac-accent);
  color: #ffffff;
  font-size: 0.76rem;
  font-weight: 600;
  padding: 6px 13px;
  border-radius: var(--radius-pill);
}

.features-section {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

.feature-card {
  background: var(--ac-surface);
  border: 1px solid var(--ac-border);
  border-radius: var(--radius-lg);
  padding: 22px;
  box-shadow: var(--ac-shadow-card);
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.feature-card:hover {
  transform: translateY(-2px);
  border-color: var(--ac-border-strong);
}

.feature-icon {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-emerald {
  background: var(--ac-emerald-soft);
  color: var(--ac-emerald-ink);
}

.icon-indigo {
  background: var(--ac-accent-soft);
  color: var(--ac-accent-ink);
}

.icon-amber {
  background: var(--ac-amber-soft);
  color: var(--ac-amber-ink);
}

.feature-card h2 {
  margin: 4px 0 0;
  font-size: 1.12rem;
}

.feature-card p {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.55;
  color: var(--ac-ink-muted);
  font-weight: 400;
}

.home-footer {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 20px 24px 28px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border-top: 1px solid var(--ac-border);
  font-size: 0.86rem;
  color: var(--ac-ink-muted);
  font-weight: 500;
  text-align: center;
}

.footer-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.footer-link {
  text-decoration: none;
  font-weight: 600;
  color: var(--ac-accent);
}

.footer-link:hover {
  text-decoration: underline;
}

@media (min-width: 900px) {
  .hero {
    grid-template-columns: 1.08fr 0.92fr;
    gap: 48px;
    padding-top: 24px;
  }

  .hero-copy {
    align-items: flex-start;
    text-align: left;
  }

  .hero-actions {
    align-items: flex-start;
  }

  .features-section {
    grid-template-columns: repeat(3, 1fr);
    gap: 18px;
  }

  .home-footer {
    flex-direction: row;
    text-align: left;
  }
}

@media (max-width: 639.98px) {
  .home-header {
    padding: 14px 16px;
  }

  .brand-name {
    font-size: 1.05rem;
  }

  .nav-cta {
    padding: 8px 14px;
    font-size: 0.86rem;
  }

  .home-main {
    padding: 12px 16px 36px;
    gap: 36px;
  }

  .hero-actions {
    width: 100%;
  }

  .btn-hero-cta {
    width: 100%;
    max-width: 340px;
    min-height: 50px;
  }
}
</style>
