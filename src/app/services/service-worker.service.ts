import { Injectable, ApplicationRef, inject } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { interval, concat, BehaviorSubject, filter, tap } from 'rxjs';

import { NotificationService } from './notification.service';

@Injectable({
    providedIn: 'root',
})
export class ServiceWorkerService {
    private updates = inject(SwUpdate);
    private notificationService = inject(NotificationService);

    private isListening = false;

    constructor() {
        const appRef = inject(ApplicationRef);
        const updates = this.updates;

        //https://angular.io/guide/service-worker-communications

        const updateAvailable$ = this.updates.versionUpdates.pipe(
            tap((event): void => {
                if (event.type === 'VERSION_DETECTED') {
                    console.log('new version detected', event);
                }
            }),
            filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'),
        );

        updateAvailable$.subscribe((event) => {
            console.log('current version is', event.currentVersion);
            console.log('available version is', event.latestVersion);

            this.notificationService.notifyRestartNotification('A new version is available!');
        });

        // Allow the app to stabilize first, before starting polling for updates with `interval()`.
        // const updateCheckTimer$ = interval(10 * 1000);
        // const appIsStable$ = appRef.isStable; //.pipe(first(isStable => isStable === true));
        // const everySixHoursOnceAppIsStable$ = concat(appIsStable$, updateCheckTimer$);
        // everySixHoursOnceAppIsStable$.subscribe(() => {
        //     updates.checkForUpdate();
        // });

        const updateCheckTimer$ = interval(6 * 60 * 60 * 1000);

        appRef.isStable.subscribe(() => {
            if (this.isListening) return;
            this.isListening = true;

            updateCheckTimer$.subscribe(() => {
                updates.checkForUpdate();
            });
        });
    }

    loadNewAppVersion() {
        document.location.reload();
    }

    checkForUpdates(): Promise<boolean> {
        return this.updates.checkForUpdate();
    }
}
