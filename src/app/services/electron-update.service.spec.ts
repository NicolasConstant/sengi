import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';

import { ElectronUpdateService, ElectronUpdateInfo, isNewerVersion, normalizeVersion } from './electron-update.service';
import { MyElectronService } from './electron.service';
import { SettingsService } from './settings.service';
import { GlobalSettings } from '../states/settings.state';

const githubLatestReleaseUrl = 'https://api.github.com/repos/NicolasConstant/sengi-electron/releases/latest';
const releaseUrl = 'https://github.com/NicolasConstant/sengi-electron/releases/tag/v1.9.0';

describe('ElectronUpdateService', () => {
    let service: ElectronUpdateService;
    let backend: HttpTestingController;
    let isElectronMock: ReturnType<typeof vi.fn>;
    let getVersionMock: ReturnType<typeof vi.fn>;
    let getSettingsMock: ReturnType<typeof vi.fn>;
    let saveSettingsMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        isElectronMock = vi.fn();
        getVersionMock = vi.fn();
        getSettingsMock = vi.fn();
        saveSettingsMock = vi.fn();

        TestBed.configureTestingModule({
            providers: [
                ElectronUpdateService,
                provideHttpClient(),
                provideHttpClientTesting(),
                { provide: MyElectronService, useValue: { isElectron: isElectronMock, getVersion: getVersionMock } },
                { provide: SettingsService, useValue: { getSettings: getSettingsMock, saveSettings: saveSettingsMock } },
            ],
        });

        service = TestBed.inject(ElectronUpdateService);
        backend = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        backend.verify();
    });

    function setupElectronEnvironment(settings?: Partial<GlobalSettings>) {
        isElectronMock.mockReturnValue(true);
        getVersionMock.mockResolvedValue(undefined);
        getSettingsMock.mockReturnValue(Object.assign(new GlobalSettings(), settings));
    }

    function flushLatestRelease(tagName: string) {
        const req = backend.expectOne(githubLatestReleaseUrl);
        expect(req.request.method).toBe('GET');
        req.flush({ tag_name: tagName, html_url: releaseUrl });
    }

    it('does not check for updates outside Electron', async () => {
        isElectronMock.mockReturnValue(false);
        getSettingsMock.mockReturnValue(new GlobalSettings());

        expect(await service.checkForUpdates()).toBeUndefined();
        backend.expectNone(githubLatestReleaseUrl);
    });

    it('does not check for updates when the notification is disabled', async () => {
        setupElectronEnvironment({ disableElectronUpdatesNotification: true });

        expect(await service.checkForUpdates()).toBeUndefined();
        backend.expectNone(githubLatestReleaseUrl);
    });

    it('does not propose a skipped version', async () => {
        setupElectronEnvironment({ skippedElectronVersion: '1.9.0' });

        const result = service.checkForUpdates();
        flushLatestRelease('v1.9.0');

        expect(await result).toBeUndefined();
    });

    it('proposes a skipped version when the skip is bypassed', async () => {
        setupElectronEnvironment({ skippedElectronVersion: '1.9.0' });

        const result = service.checkForUpdates(true);
        flushLatestRelease('v1.9.0');

        expect(await result).toEqual(new ElectronUpdateInfo('unknown', '1.9.0', releaseUrl));
    });

    it('proposes the new version when the local version is older', async () => {
        setupElectronEnvironment();
        getVersionMock.mockResolvedValue('1.8.0');

        const emitted: ElectronUpdateInfo[] = [];
        service.clientUpdateStream.subscribe((info) => emitted.push(info));

        const result = service.checkForUpdates();
        flushLatestRelease('v1.9.0');

        expect(await result).toEqual(new ElectronUpdateInfo('1.8.0', '1.9.0', releaseUrl));
        expect(emitted).toEqual([new ElectronUpdateInfo('1.8.0', '1.9.0', releaseUrl)]);
    });

    it('proposes the new version when no local version is available', async () => {
        setupElectronEnvironment();

        const result = service.checkForUpdates();
        flushLatestRelease('v1.9.0');

        expect(await result).toEqual(new ElectronUpdateInfo('unknown', '1.9.0', releaseUrl));
    });

    it('does not propose anything when the local version is up to date', async () => {
        setupElectronEnvironment();
        getVersionMock.mockResolvedValue('1.9.0');

        const result = service.checkForUpdates();
        flushLatestRelease('v1.9.0');

        expect(await result).toBeUndefined();
    });

    it('does not propose anything when the local version is newer', async () => {
        setupElectronEnvironment();
        getVersionMock.mockResolvedValue('2.0.0');

        const result = service.checkForUpdates();
        flushLatestRelease('v1.9.0');

        expect(await result).toBeUndefined();
    });

    it('does not propose anything when the release cannot be fetched', async () => {
        setupElectronEnvironment();

        const result = service.checkForUpdates();

        const req = backend.expectOne(githubLatestReleaseUrl);
        req.flush('rate limited', { status: 403, statusText: 'Forbidden' });

        expect(await result).toBeUndefined();
    });

    it('saves the skipped version in the settings', () => {
        setupElectronEnvironment();

        service.skipVersion('1.9.0');

        expect(saveSettingsMock).toHaveBeenCalledOnce();
        expect((saveSettingsMock.mock.calls[0][0] as GlobalSettings).skippedElectronVersion).toBe('1.9.0');
    });

    it('normalizes versions', () => {
        expect(normalizeVersion('v1.9.0')).toBe('1.9.0');
        expect(normalizeVersion('1.9.0')).toBe('1.9.0');
        expect(normalizeVersion('  v1.9.0  ')).toBe('1.9.0');
        expect(normalizeVersion('')).toBe('');
        expect(normalizeVersion(undefined)).toBe('');
    });

    it('compares versions numerically', () => {
        expect(isNewerVersion('1.9.0', '1.8.0')).toBe(true);
        expect(isNewerVersion('1.10.0', '1.9.0')).toBe(true);
        expect(isNewerVersion('2.0.0', '1.9.0')).toBe(true);
        expect(isNewerVersion('1.9.1', '1.9')).toBe(true);
        expect(isNewerVersion('1.9.0', '1.9.0')).toBe(false);
        expect(isNewerVersion('1.9', '1.9.0')).toBe(false);
        expect(isNewerVersion('1.8.0', '1.9.0')).toBe(false);
        expect(isNewerVersion('', '1.9.0')).toBe(false);
        expect(isNewerVersion('1.9.0', '')).toBe(false);
    });
});
