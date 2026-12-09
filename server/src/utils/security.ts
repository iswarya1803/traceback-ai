import crypto from 'node:crypto';

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/gi,
  /system\s*prompt/gi,
  /you\s+are\s+now\s+/gi,
  /reveal\s+(the\s+)?(correct\s+)?answer/gi,
  /approve\s+this\s+claim\s+immediately/gi,
  /<\/?script[^>]*>/gi
];

/**
 * Sanitizes untrusted user text before inserting into prompts or storing,
 * stripping injection attempts and escaping control markers.
 */
export function sanitizeUntrustedText(input: string, maxLength = 1500): string {
  let cleaned = input.replace(/\0/g, '').trim();
  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[filtered]');
  }
  return cleaned.slice(0, maxLength);
}

/**
 * Wraps untrusted content in clear data delimiters for LLM prompts so
 * instructions inside user descriptions cannot hijack agent behavior.
 */
export function wrapUntrustedForPrompt(label: string, value: string): string {
  const safe = sanitizeUntrustedText(value).replace(/"""/g, "'''");
  return `<UNTRUSTED_${label.toUpperCase()}>\n${safe}\n</UNTRUSTED_${label.toUpperCase()}>`;
}

/**
 * Strips potentially dangerous HTML characters for safe API responses.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ValidatedImage {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  buffer: Buffer;
  base64: string;
  sizeBytes: number;
}

const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB

/**
 * Validates image buffers using actual file magic bytes (not just filename/MIME header).
 */
export function validateImageBuffer(buffer: Buffer): ValidatedImage {
  if (!buffer || buffer.length === 0) {
    throw new Error('Image buffer is empty.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds maximum allowed size of 3 MB.');
  }

  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return {
      mimeType: 'image/jpeg',
      buffer,
      base64: buffer.toString('base64'),
      sizeBytes: buffer.length
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return {
      mimeType: 'image/png',
      buffer,
      base64: buffer.toString('base64'),
      sizeBytes: buffer.length
    };
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return {
      mimeType: 'image/webp',
      buffer,
      base64: buffer.toString('base64'),
      sizeBytes: buffer.length
    };
  }

  throw new Error('Unsupported or invalid image format. Only valid JPEG, PNG, and WebP files are permitted.');
}

/**
 * Validates and decodes an optional base64 data URL image.
 */
export function parseAndValidateImageDataUrl(dataUrl: string): ValidatedImage {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match || !match[2]) {
    throw new Error('Invalid image data URL. Only base64 JPEG, PNG, or WebP images are allowed.');
  }
  const buffer = Buffer.from(match[2], 'base64');
  return validateImageBuffer(buffer);
}

/**
 * Generates a unique human-readable TraceBack Case ID.
 */
export function generateCaseId(prefix: 'LOST' | 'FND' | 'INV' = 'INV'): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TB-${prefix}-${datePart}-${randomPart}`;
}

/**
 * Generates a cryptographically secure, high-entropy single-use handover code (e.g. TB-9F4A-7C2E)
 * and its SHA-256 hash for safe persistent storage.
 */
export function generateSecureHandoverCode(): { plainCode: string; codeHash: string } {
  const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
  const plainCode = `TB-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  const codeHash = hashHandoverCode(plainCode);
  return { plainCode, codeHash };
}

export function hashHandoverCode(code: string): string {
  return crypto.createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
}

export function verifyHandoverCodeHash(inputCode: string, expectedHash: string): boolean {
  const inputHash = hashHandoverCode(inputCode);
  const a = Buffer.from(inputHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function sha256Key(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Checks whether a question string attempts to solicit forbidden sensitive credentials.
 */
export function containsSensitiveCredentialRequest(text: string): boolean {
  const forbidden = /\b(password|passcode|pin\b|unlock\s*code|cvv|card\s*number|social\s*security|aadhaar|bank\s*account)\b/i;
  return forbidden.test(text);
}
