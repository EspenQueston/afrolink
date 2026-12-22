import { describe, expect, it } from 'vitest';
import {
  canRecallMessage,
  CHAT_RECALL_WINDOW_MS,
  decryptChatMessage,
  encryptChatMessage,
  extractAfroLinkPreviewTarget,
  generateWrappedConversationDek
} from './chat-crypto';

describe('AfroLink Encrypted Chat Crypto (AES-256-GCM)', () => {
  it('wraps a conversation DEK, encrypts with unique IVs, and decrypts cleanly', () => {
    const dek = generateWrappedConversationDek();
    const msg = 'Bonjour 👋 Pouvez-vous confirmer le tarif fret aérien vers Brazzaville ?';
    const enc1 = encryptChatMessage(msg, dek);
    const enc2 = encryptChatMessage(msg, dek);

    expect(enc1.ciphertext).not.toBe(msg);
    expect(enc1.iv).not.toBe(enc2.iv);
    expect(decryptChatMessage(enc1, dek)).toBe(msg);
    expect(decryptChatMessage(enc2, dek)).toBe(msg);
  });

  it('rejects tampered ciphertext or wrong DEK via GCM authTag', () => {
    const dekA = generateWrappedConversationDek();
    const dekB = generateWrappedConversationDek();
    const enc = encryptChatMessage('Secret B2B quote ¥4500', dekA);

    expect(() => decryptChatMessage(enc, dekB)).toThrow();
    expect(() =>
      decryptChatMessage({ ...enc, ciphertext: `${enc.ciphertext.slice(0, -2)}AA` }, dekA)
    ).toThrow();
  });

  it('enforces the strict 5-minute recall window and extracts safe internal AfroLink links only', () => {
    const now = Date.parse('2026-12-22T15:00:00Z');
    const twoMinAgo = new Date(now - 2 * 60 * 1000).toISOString();
    const sixMinAgo = new Date(now - (CHAT_RECALL_WINDOW_MS + 60 * 1000)).toISOString();

    expect(canRecallMessage(twoMinAgo, now)).toBe(true);
    expect(canRecallMessage(sixMinAgo, now)).toBe(false);

    expect(
      extractAfroLinkPreviewTarget('Regarde ce cargo: http://localhost:3100/fr/places/sup-cargo-guangzhou-afrique')
    ).toEqual({ kind: 'place', slug: 'sup-cargo-guangzhou-afrique' });
    expect(extractAfroLinkPreviewTarget('Guide: /en/guides/guangzhou-sourcing')).toEqual({
      kind: 'guide',
      slug: 'guangzhou-sourcing'
    });
    expect(extractAfroLinkPreviewTarget('https://evil.example.com/phishing')).toBeNull();
  });
});
