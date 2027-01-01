// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { copyText } from '../lib/output';

afterEach(() => { vi.restoreAllMocks(); });

it('places the copy fallback textarea inside the open dialog', async () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) } });
  const dialog = document.createElement('dialog');
  dialog.setAttribute('open', '');
  document.body.append(dialog);
  document.execCommand = vi.fn(() => {
    expect(dialog.querySelector('textarea')?.value).toBe('digest text');
    return true;
  });
  expect(await copyText('digest text')).toBe(true);
  expect(document.execCommand).toHaveBeenCalledWith('copy');
  expect(dialog.querySelector('textarea')).toBeNull();
  dialog.remove();
});
