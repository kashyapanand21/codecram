import { expect, it } from 'vitest';
import { DEFAULT_IGNORE_TEXT } from '../lib/defaultIgnore';
import { prefsForStorage, resolveIgnoreText } from '../hooks/useIngest';

it('treats both the current and previous saved defaults as uncustomized', () => {
  const previous = DEFAULT_IGNORE_TEXT
    .replace('*.p12\n*.pfx\n*.jks\n*.keystore\n', '')
    .replace('id_ecdsa\n.npmrc\n.netrc\n.pypirc\n.envrc\n*.tfvars\n*.tfstate\ncredentials.json\nservice-account*.json\n', '');
  expect(resolveIgnoreText(DEFAULT_IGNORE_TEXT)).toBe(DEFAULT_IGNORE_TEXT);
  expect(resolveIgnoreText(previous)).toBe(DEFAULT_IGNORE_TEXT);
  expect(resolveIgnoreText('*.custom-secret')).toBe('*.custom-secret');
});

it('stores ignoreText only for a customized list', () => {
  const base = { ignoreText: DEFAULT_IGNORE_TEXT, maxSizeKB: 300, format: 'text' as const, keepHistory: true };
  expect(prefsForStorage(base)).not.toHaveProperty('ignoreText');
  expect(prefsForStorage({ ...base, ignoreText: '*.custom-secret' }).ignoreText).toBe('*.custom-secret');
});
