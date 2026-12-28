import { Injectable } from '@angular/core';
import { gcm } from '@noble/ciphers/aes.js';
import { randomBytes } from '@noble/ciphers/utils.js';
import { scrypt } from '@noble/hashes/scrypt.js';

export class UnsupportedArchiveError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'UnsupportedArchiveError';
    }
}

export class ArchiveDecryptionError extends Error {
    constructor() {
        super('Wrong password or corrupted archive.');
        this.name = 'ArchiveDecryptionError';
    }
}

interface ArchiveEnvelope {
    format: string;
    version: number;
    createdAt: string;
    encryption: {
        cipher: string;
        kdf: string;
        N: number;
        r: number;
        p: number;
        salt: string;
        iv: string;
    };
    payload: string;
}

@Injectable({ providedIn: 'root' })
export class SettingsArchiveService {
    private static readonly StateStorageKey = '@@STATE';
    private static readonly ArchiveFormat = 'sengi-settings-archive';
    private static readonly ArchiveVersion = 1;
    private static readonly ScryptParams = { N: 131072, r: 8, p: 1, dkLen: 32 };

    private readonly textEncoder = new TextEncoder();
    private readonly textDecoder = new TextDecoder();

    async createArchive(password: string): Promise<Blob> {
        const state = localStorage.getItem(SettingsArchiveService.StateStorageKey);
        if (!state) {
            throw new Error('No local settings to export.');
        }

        await this.yieldToUi();

        const salt = randomBytes(16);
        const key = scrypt(this.textEncoder.encode(password), salt, SettingsArchiveService.ScryptParams);
        const iv = randomBytes(12);
        const cipher = gcm(key, iv);
        const ciphertext = cipher.encrypt(this.textEncoder.encode(state));

        const envelope: ArchiveEnvelope = {
            format: SettingsArchiveService.ArchiveFormat,
            version: SettingsArchiveService.ArchiveVersion,
            createdAt: new Date().toISOString(),
            encryption: {
                cipher: 'aes-256-gcm',
                kdf: 'scrypt',
                N: SettingsArchiveService.ScryptParams.N,
                r: SettingsArchiveService.ScryptParams.r,
                p: SettingsArchiveService.ScryptParams.p,
                salt: this.toBase64(salt),
                iv: this.toBase64(iv),
            },
            payload: this.toBase64(ciphertext),
        };

        return new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
    }

    applyImportedState(state: string): void {
        localStorage.setItem(SettingsArchiveService.StateStorageKey, state);
    }

    async openArchive(file: File, password: string): Promise<string> {
        const envelope = this.parseEnvelope(await this.readAsText(file));
        this.validateEnvelope(envelope);

        await this.yieldToUi();

        const salt = this.fromBase64(envelope.encryption.salt);
        const iv = this.fromBase64(envelope.encryption.iv);
        const key = scrypt(this.textEncoder.encode(password), salt, {
            N: envelope.encryption.N,
            r: envelope.encryption.r,
            p: envelope.encryption.p,
            dkLen: SettingsArchiveService.ScryptParams.dkLen,
        });

        let plaintext: Uint8Array;
        try {
            plaintext = gcm(key, iv).decrypt(this.fromBase64(envelope.payload));
        } catch (err) {
            throw new ArchiveDecryptionError();
        }

        const content = this.textDecoder.decode(plaintext);
        this.validateState(content);
        return content;
    }

    private parseEnvelope(content: string): ArchiveEnvelope {
        try {
            return JSON.parse(content);
        } catch (err) {
            throw new UnsupportedArchiveError('The selected file is not a Sengi settings archive.');
        }
    }

    private validateEnvelope(envelope: ArchiveEnvelope): void {
        if (!envelope || envelope.format !== SettingsArchiveService.ArchiveFormat) {
            throw new UnsupportedArchiveError('The selected file is not a Sengi settings archive.');
        }

        if (envelope.version !== SettingsArchiveService.ArchiveVersion) {
            throw new UnsupportedArchiveError('This archive was created by an incompatible Sengi version.');
        }

        const encryption = envelope.encryption;
        const isEncryptionValid =
            encryption.cipher === 'aes-256-gcm' &&
            encryption.kdf === 'scrypt' &&
            !!encryption.N &&
            !!encryption.r &&
            !!encryption.p &&
            !!encryption.salt &&
            !!encryption.iv &&
            !!envelope.payload;

        if (!isEncryptionValid) {
            throw new UnsupportedArchiveError('The archive contains unsupported encryption parameters.');
        }
    }

    private validateState(plaintext: string): void {
        let state: unknown;
        try {
            state = JSON.parse(plaintext);
        } catch (err) {
            throw new ArchiveDecryptionError();
        }

        if (!state || typeof state !== 'object') {
            throw new UnsupportedArchiveError('The decrypted archive does not contain a valid Sengi settings state.');
        }
    }

    private toBase64(bytes: Uint8Array): string {
        let binary = '';
        for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }

    private fromBase64(base64: string): Uint8Array {
        try {
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            return bytes;
        } catch (err) {
            throw new UnsupportedArchiveError('The archive contains invalid encrypted data.');
        }
    }

    private readAsText(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
        });
    }

    private yieldToUi(): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, 50));
    }
}
