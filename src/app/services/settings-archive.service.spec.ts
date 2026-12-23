import { vi } from 'vitest';

import { ArchiveDecryptionError, SettingsArchiveService, UnsupportedArchiveError } from './settings-archive.service';

class InMemoryStorage {
    private readonly data = new Map<string, string>();

    getItem(key: string): string | null {
        return this.data.has(key) ? this.data.get(key)! : null;
    }

    setItem(key: string, value: string): void {
        this.data.set(key, value);
    }

    removeItem(key: string): void {
        this.data.delete(key);
    }

    clear(): void {
        this.data.clear();
    }
}

describe('SettingsArchiveService', () => {
    const password = 'correct horse battery staple';
    const fakeState = JSON.stringify({ anything: 'the state may contain', items: [1, 2, 3] });

    let service: SettingsArchiveService;
    let archiveBlob: Blob;
    let archiveFile: File;

    beforeAll(async () => {
        vi.stubGlobal('localStorage', new InMemoryStorage());
        localStorage.setItem('@@STATE', fakeState);
        service = new SettingsArchiveService();
        archiveBlob = await service.createArchive(password);
        archiveFile = new File([archiveBlob], 'sengi-settings-backup.json', { type: 'application/json' });
    });

    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem('@@STATE', fakeState);
    });

    it('should create an archive with the expected envelope', async () => {
        const envelope = JSON.parse(await readBlobText(archiveBlob));

        expect(envelope.format).toBe('sengi-settings-archive');
        expect(envelope.version).toBe(1);
        expect(envelope.createdAt).toBeDefined();
        expect(envelope.encryption.cipher).toBe('aes-256-gcm');
        expect(envelope.encryption.kdf).toBe('scrypt');
        expect(envelope.encryption.N).toBe(131072);
        expect(envelope.encryption.r).toBe(8);
        expect(envelope.encryption.p).toBe(1);
        expect(envelope.encryption.salt).toBeDefined();
        expect(envelope.encryption.iv).toBeDefined();
        expect(envelope.payload).toBeDefined();
    });

    it('should restore the state from an archive created with the same password', async () => {
        const restored = await service.openArchive(archiveFile, password);
        expect(JSON.parse(restored)).toEqual(JSON.parse(fakeState));
    });

    it('should restore an empty object state', async () => {
        localStorage.setItem('@@STATE', '{}');

        const blob = await service.createArchive(password);
        const file = new File([blob], 'empty.json', { type: 'application/json' });
        const restored = await service.openArchive(file, password);

        expect(restored).toBe('{}');
    });

    it('should fail to open an archive with the wrong password', async () => {
        await expect(service.openArchive(archiveFile, 'wrong password')).rejects.toBeInstanceOf(ArchiveDecryptionError);
    });

    it('should fail to open an archive with a tampered payload', async () => {
        const envelope = JSON.parse(await readBlobText(archiveBlob));
        const tamperedBytes = Uint8Array.from(atob(envelope.payload), (c) => c.charCodeAt(0));
        tamperedBytes[0] ^= 0xff;
        envelope.payload = btoa(String.fromCharCode(...tamperedBytes));

        const tamperedFile = new File([JSON.stringify(envelope)], 'tampered.json', { type: 'application/json' });
        await expect(service.openArchive(tamperedFile, password)).rejects.toBeInstanceOf(ArchiveDecryptionError);
    });

    it('should reject a file that is not json', async () => {
        const notJson = new File(['this is not json'], 'backup.txt', { type: 'text/plain' });
        await expect(service.openArchive(notJson, password)).rejects.toBeInstanceOf(UnsupportedArchiveError);
    });

    it('should reject a json file that is not a sengi archive', async () => {
        const foreign = new File(['{"something": "else"}'], 'foreign.json', { type: 'application/json' });
        await expect(service.openArchive(foreign, password)).rejects.toBeInstanceOf(UnsupportedArchiveError);
    });

    it('should reject an archive created by an incompatible version', async () => {
        const envelope = JSON.parse(await readBlobText(archiveBlob));
        envelope.version = 999;

        const futureFile = new File([JSON.stringify(envelope)], 'future.json', { type: 'application/json' });
        await expect(service.openArchive(futureFile, password)).rejects.toBeInstanceOf(UnsupportedArchiveError);
    });

    it('should fail to create an archive when there is no stored state', async () => {
        localStorage.clear();
        await expect(service.createArchive(password)).rejects.toThrow('No local settings to export.');
    });

    it('should write the imported state back to the local storage', () => {
        localStorage.clear();
        service.applyImportedState(fakeState);
        expect(localStorage.getItem('@@STATE')).toBe(fakeState);
    });
});

function readBlobText(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blob);
    });
}
