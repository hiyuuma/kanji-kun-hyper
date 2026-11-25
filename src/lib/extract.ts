const MAX_LEN = 6000;

const REPLY_HEADER =
  /^(On .+ wrote:|-----Original Message-----|From:.+\nSent:.+\nTo:.+)/im;

const SIGNATURE_MARKERS = [
  /^--\s*$/m,
  /よろしくお願いします[\s\S]{0,200}$/,
  /Best regards[\s\S]{0,200}$/i,
];

export function cleanPageText(raw: string): string {
  let text = raw.replace(/\r\n/g, '\n');

  const lines = text.split('\n');
  const filtered: string[] = [];
  let inSignature = false;

  for (const line of lines) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('>')) continue;
    if (REPLY_HEADER.test(line)) continue;

    if (!inSignature) {
      for (const marker of SIGNATURE_MARKERS) {
        if (marker.test(line) || (marker.source.startsWith('^--') && trimmed === '--')) {
          inSignature = true;
          break;
        }
      }
    }
    if (inSignature) continue;
    filtered.push(line);
  }

  text = filtered.join('\n');

  const dashSig = text.search(/\n--\s*\n/);
  if (dashSig >= 0) {
    text = text.slice(0, dashSig);
  }
  const yoroshiku = text.search(/\nよろしくお願いします/);
  if (yoroshiku >= 0) {
    text = text.slice(0, yoroshiku);
  }

  text = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

  if (text.length > MAX_LEN) {
    text = text.slice(0, MAX_LEN);
  }
  return text;
}

export function contentHash(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}