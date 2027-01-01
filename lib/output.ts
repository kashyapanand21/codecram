import type { DigestFormat } from './types';

/** Returns false when the browser refuses (no focus, blocked permission, plain http). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    (document.querySelector('dialog[open]') ?? document.body).append(area);
    area.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}

export function downloadText(text: string, name: string, format: DigestFormat) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name.replace(/[^\w.-]+/g, '-') || 'codecram'}-digest.${format === 'markdown' ? 'md' : 'txt'}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // some browsers start the download late
}
