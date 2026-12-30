import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { lastValueFrom, Subject } from 'rxjs';

import { MyElectronService } from './electron.service';
import { SettingsService } from './settings.service';

const githubReleasesUrl = 'https://api.github.com/repos/NicolasConstant/sengi-electron/releases';

@Injectable({
    providedIn: 'root',
})
export class ElectronUpdateService {
    private readonly httpClient = inject(HttpClient);
    private readonly electronService = inject(MyElectronService);
    private readonly settingsService = inject(SettingsService);

    readonly clientUpdateStream = new Subject<ElectronUpdateInfo>();

    checkForUpdates(bypassSkip = false): Promise<ElectronUpdateInfo | undefined> {
        if (!this.electronService.isElectron()) return Promise.resolve(undefined);

        const settings = this.settingsService.getSettings();
        if (settings.disableElectronUpdatesNotification) return Promise.resolve(undefined);

        const latestReleasePromise = lastValueFrom(this.httpClient.get<GitHubLatestRelease>(`${githubReleasesUrl}/latest`));
        const localVersionPromise = this.electronService.getVersion().catch((err) => {
            console.error(err);
            return undefined;
        });

        return Promise.all([latestReleasePromise, localVersionPromise])
            .then(([release, localVersion]) => {
                const newVersion = normalizeVersion(release.tag_name);
                if (!newVersion) return undefined;

                if (!bypassSkip && settings.skippedElectronVersion === newVersion) return undefined;

                if (localVersion && !isNewerVersion(newVersion, normalizeVersion(localVersion))) return undefined;

                const updateInfo = new ElectronUpdateInfo(
                    localVersion ? normalizeVersion(localVersion) : 'unknown',
                    newVersion,
                    release.html_url,
                );
                this.clientUpdateStream.next(updateInfo);
                return updateInfo;
            })
            .catch((err) => {
                console.error(err);
                return undefined;
            });
    }

    skipVersion(version: string) {
        const settings = this.settingsService.getSettings();
        settings.skippedElectronVersion = version;
        this.settingsService.saveSettings(settings);
    }
}

export class ElectronUpdateInfo {
    constructor(
        public currentVersion: string,
        public newVersion: string,
        public releaseUrl: string,
    ) {}
}

interface GitHubLatestRelease {
    tag_name: string;
    html_url: string;
}

export function normalizeVersion(version: string | undefined): string {
    return version ? version.trim().replace(/^v/i, '') : '';
}

export function isNewerVersion(candidate: string, current: string): boolean {
    if (!candidate || !current) return false;

    const candidateParts = candidate.split('.').map((x) => parseInt(x, 10) || 0);
    const currentParts = current.split('.').map((x) => parseInt(x, 10) || 0);

    for (let i = 0; i < Math.max(candidateParts.length, currentParts.length); i++) {
        const candidatePart = candidateParts[i] || 0;
        const currentPart = currentParts[i] || 0;

        if (candidatePart > currentPart) return true;
        if (candidatePart < currentPart) return false;
    }

    return false;
}
