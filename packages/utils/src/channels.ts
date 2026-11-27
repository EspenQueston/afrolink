const TRACKING_REF_PATTERN = /\[Ref:\s*(AFL-\d{4}-[A-Z0-9]{4,12})\]/i;

function assertValidTrackingRef(trackingRef: string): string {
  const trimmed = trackingRef.trim();
  if (trimmed.length === 0 || /[\r\n]/.test(trackingRef)) {
    throw new Error('trackingRef must not be empty or contain CR/LF characters.');
  }
  return trimmed;
}

/**
 * Formats a prefilled partner message ensuring `[Ref: <trackingRef>]` is appended once.
 */
export function formatTrackedMessage(introText: string, trackingRef: string): string {
  const ref = assertValidTrackingRef(trackingRef);
  const trimmedIntro = introText.trim();
  if (trimmedIntro.includes(`[Ref: ${ref}]`)) {
    return trimmedIntro;
  }
  return trimmedIntro.length > 0 ? `${trimmedIntro} [Ref: ${ref}]` : `[Ref: ${ref}]`;
}

/**
 * Construit un lien externe WhatsApp avec identifiant de suivi AfroLink injecté.
 */
export function buildTrackedWhatsAppUrl(
  phoneE164: string,
  trackingRef: string,
  introText: string
): string {
  const digits = phoneE164.replace(/[^\d]/g, '');
  if (digits.length < 6) {
    throw new Error('Invalid phone number for WhatsApp link.');
  }
  const message = formatTrackedMessage(introText, trackingRef);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/**
 * Builds a copy-ready tracked message for WeChat contact initiation.
 */
export function buildTrackedWeChatMessage(params: {
  wechatId: string;
  trackingRef: string;
  introText: string;
}): {
  wechatId: string;
  trackingRef: string;
  message: string;
  copyText: string;
} {
  const wechatId = params.wechatId.trim();
  if (wechatId.length === 0) {
    throw new Error('wechatId must not be empty.');
  }
  const trackingRef = assertValidTrackingRef(params.trackingRef);
  const message = formatTrackedMessage(params.introText, trackingRef);
  const copyText = `WeChat: ${wechatId}\n${message}`;
  return {
    wechatId,
    trackingRef,
    message,
    copyText
  };
}

/**
 * Builds an email mailto: URI and tracked subject/body containing `[Ref: <trackingRef>]`.
 */
export function buildTrackedEmailMailto(params: {
  email: string;
  trackingRef: string;
  subject: string;
  body: string;
}): {
  mailtoUrl: string;
  subject: string;
  body: string;
} {
  if (/[\r\n]/.test(params.email)) {
    throw new Error('Invalid email address for mailto link.');
  }
  const email = params.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Invalid email address for mailto link.');
  }
  const trackingRef = assertValidTrackingRef(params.trackingRef);
  const sanitizedSubject = params.subject.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  const subject = formatTrackedMessage(sanitizedSubject, trackingRef);
  const body = formatTrackedMessage(params.body, trackingRef);
  const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return {
    mailtoUrl,
    subject,
    body
  };
}

/**
 * Extracts an AfroLink tracking reference (`AFL-YYYY-XXXXXX`) from a message body or subject.
 */
export function extractTrackingReference(text: string): string | null {
  const match = text.match(TRACKING_REF_PATTERN);
  return match ? match[1]!.toUpperCase() : null;
}
