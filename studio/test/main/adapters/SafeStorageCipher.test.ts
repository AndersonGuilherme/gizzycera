import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SafeStorageCipher, type SystemStorage } from '../../../src/main/adapters/SafeStorageCipher.ts';

// A stand-in for Electron's safeStorage: "encrypts" by reversing the bytes, on a chosen Linux backend.
const storage = (available: boolean, backend = 'gnome_libsecret'): SystemStorage => ({
  isEncryptionAvailable: () => available,
  getSelectedStorageBackend: () => backend,
  encryptString: (text) => Buffer.from([...Buffer.from(text, 'utf8')].reverse()),
  decryptString: (sealed) => Buffer.from([...sealed].reverse()).toString('utf8'),
});

test('a key sealed by the system storage opens again, and the sealed text never holds the key', () => {
  const cipher = new SafeStorageCipher(storage(true), 'win32');
  const sealed = cipher.encrypt('AIza-secret');
  assert.equal(sealed.includes('AIza-secret'), false);
  assert.equal(cipher.decrypt(sealed), 'AIza-secret');
});

test('Linux with no secret store (basic_text: a hard-coded password) is not a keychain: keys go to the warned file instead', () => {
  assert.equal(new SafeStorageCipher(storage(true, 'basic_text'), 'linux').available(), false);
  assert.equal(new SafeStorageCipher(storage(true, 'gnome_libsecret'), 'linux').available(), true);
  assert.equal(new SafeStorageCipher(storage(true, 'basic_text'), 'win32').available(), true, 'the backend name is Linux only');
  assert.equal(new SafeStorageCipher(storage(false), 'darwin').available(), false);
});
