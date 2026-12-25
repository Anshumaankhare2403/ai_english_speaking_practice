import fs from 'node:fs';
import path from 'node:path';

export type CredentialKey = 'cloud-llm-api-key' | 'cloud-speech-api-key';

const SERVICE_NAME = 'SpeakMateAI';

interface KeyringEntryLike {
  getPassword(): string | null;
  setPassword(password: string): void;
  deletePassword(): boolean;
}

interface KeyringModuleLike {
  Entry: new (service: string, account: string) => KeyringEntryLike;
}

interface SafeStorageLike {
  isEncryptionAvailable(): boolean;
  encryptString(plainText: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

export interface CredentialStore {
  backendName(): 'windows-credential-manager' | 'electron-dpapi';
  getSecret(key: CredentialKey): string | null;
  setSecret(key: CredentialKey, value: string): void;
  deleteSecret(key: CredentialKey): void;
  maskSecret(secret: string | null): string | null;
}

function tryLoadKeyring(): KeyringModuleLike | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@napi-rs/keyring') as KeyringModuleLike;
    if (mod && typeof mod.Entry === 'function') {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
}

function tryLoadElectronSafeStorage(): SafeStorageLike | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const electron = require('electron') as { safeStorage?: SafeStorageLike };
    if (electron?.safeStorage?.isEncryptionAvailable?.()) {
      return electron.safeStorage;
    }
    return null;
  } catch {
    return null;
  }
}

export class HybridCredentialStore implements CredentialStore {
  private readonly vaultFilePath: string;
  private readonly keyring: KeyringModuleLike | null;
  private readonly safeStorage: SafeStorageLike | null;
  private readonly memoryFallback = new Map<string, string>();
  private readonly useKeyring: boolean;

  constructor(userDataDir: string, options?: { forceDpapiOnly?: boolean }) {
    this.vaultFilePath = path.join(userDataDir, 'credentials.dpapi.json');
    this.keyring = options?.forceDpapiOnly ? null : tryLoadKeyring();
    this.safeStorage = tryLoadElectronSafeStorage();
    this.useKeyring = this.probeKeyring();
  }

  private probeKeyring(): boolean {
    if (!this.keyring) return false;
    try {
      const probe = new this.keyring.Entry(SERVICE_NAME, '__probe__');
      probe.getPassword();
      return true;
    } catch {
      return false;
    }
  }

  backendName(): 'windows-credential-manager' | 'electron-dpapi' {
    return this.useKeyring ? 'windows-credential-manager' : 'electron-dpapi';
  }

  getSecret(key: CredentialKey): string | null {
    if (this.useKeyring && this.keyring) {
      try {
        const entry = new this.keyring.Entry(SERVICE_NAME, key);
        const value = entry.getPassword();
        if (value && value.length > 0) return value;
      } catch {
        // Fall through to encrypted vault fallback
      }
    }

    const vault = this.readDpapiVault();
    const encoded = vault[key];
    if (encoded && this.safeStorage) {
      try {
        return this.safeStorage.decryptString(Buffer.from(encoded, 'base64'));
      } catch {
        return null;
      }
    }

    return this.memoryFallback.get(key) ?? null;
  }

  setSecret(key: CredentialKey, value: string): void {
    const trimmed = value.trim();
    if (!trimmed) {
      this.deleteSecret(key);
      return;
    }

    if (this.useKeyring && this.keyring) {
      try {
        const entry = new this.keyring.Entry(SERVICE_NAME, key);
        entry.setPassword(trimmed);
        return;
      } catch {
        // Fall through to DPAPI encrypted vault
      }
    }

    if (this.safeStorage) {
      const vault = this.readDpapiVault();
      vault[key] = this.safeStorage.encryptString(trimmed).toString('base64');
      this.writeDpapiVault(vault);
      return;
    }

    // In-memory only (e.g., unit tests without Electron/Windows CredMan); never write plaintext to disk
    this.memoryFallback.set(key, trimmed);
  }

  deleteSecret(key: CredentialKey): void {
    if (this.useKeyring && this.keyring) {
      try {
        const entry = new this.keyring.Entry(SERVICE_NAME, key);
        entry.deletePassword();
      } catch {
        // Ignore if not present
      }
    }

    const vault = this.readDpapiVault();
    if (key in vault) {
      delete vault[key];
      this.writeDpapiVault(vault);
    }

    this.memoryFallback.delete(key);
  }

  maskSecret(secret: string | null): string | null {
    if (!secret) return null;
    if (secret.length <= 6) return '••••••';
    const prefix = secret.slice(0, 3);
    const suffix = secret.slice(-4);
    return `${prefix}••••${suffix}`;
  }

  private readDpapiVault(): Record<string, string> {
    try {
      if (!fs.existsSync(this.vaultFilePath)) return {};
      const raw = fs.readFileSync(this.vaultFilePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...(parsed as Record<string, string>) };
      }
      return {};
    } catch {
      return {};
    }
  }

  private writeDpapiVault(vault: Record<string, string>): void {
    fs.mkdirSync(path.dirname(this.vaultFilePath), { recursive: true });
    fs.writeFileSync(this.vaultFilePath, JSON.stringify(vault, null, 2), 'utf8');
  }
}
