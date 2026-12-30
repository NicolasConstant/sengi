import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { Subscription, Observable, Subject, debounceTime, map } from 'rxjs';
import { Select, Store } from '@ngxs/store';

import { faTimes } from '@fortawesome/free-solid-svg-icons';

import { NavigationService, LeftPanelType, OpenLeftPanelEvent } from './services/navigation.service';
import { StreamElement } from './states/streams.state';
import { AccountInfo, AddAccount } from './states/accounts.state';
import { OpenMediaEvent } from './models/common.model';
import { ToolsService } from './services/tools.service';
import { MediaService } from './services/media.service';
import { ServiceWorkerService } from './services/service-worker.service';
import { AuthService, CurrentAuthProcess } from './services/auth.service';

import { MastodonWrapperService } from './services/mastodon-wrapper.service';
import { TokenData, Account } from './services/models/mastodon.interfaces';
import { NotificationService } from './services/notification.service';
import { ElectronUpdateService, ElectronUpdateInfo } from './services/electron-update.service';
import { AppInfo, RegisteredAppsStateModel, RemoveRegisteredApp } from './states/registered-apps.state';
import { HttpErrorResponse } from '@angular/common/http';
import { NgClass } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { TutorialEnhancedComponent } from './components/tutorial-enhanced/tutorial-enhanced.component';
import { MediaViewerComponent } from './components/media-viewer/media-viewer.component';
import { AddToListDialogComponent } from './components/add-to-list/add-to-list-dialog.component';
import { SettingsTransferDialogComponent, SettingsTransferMode } from './components/settings-transfer/settings-transfer-dialog.component';
import { LeftSideBarComponent } from './components/left-side-bar/left-side-bar.component';
import { TutorialComponent } from './components/tutorial/tutorial.component';
import { FloatingColumnComponent } from './components/floating-column/floating-column.component';
import { NotificationHubComponent } from './components/notification-hub/notification-hub.component';
import { StreamsSelectionFooterComponent } from './components/streams-selection-footer/streams-selection-footer.component';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./app.component.scss'],
    imports: [
        NgClass,
        FaIconComponent,
        TutorialEnhancedComponent,
        MediaViewerComponent,
        AddToListDialogComponent,
        SettingsTransferDialogComponent,
        LeftSideBarComponent,
        TutorialComponent,
        FloatingColumnComponent,
        NotificationHubComponent,
        RouterOutlet,
        StreamsSelectionFooterComponent,
    ],
})
export class AppComponent implements OnInit, OnDestroy {
    private readonly router = inject(Router);
    private readonly notificationService = inject(NotificationService);
    private readonly electronUpdateService = inject(ElectronUpdateService);
    private readonly store = inject(Store);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly authService = inject(AuthService);
    private readonly activatedRoute = inject(ActivatedRoute);
    private readonly serviceWorkerService = inject(ServiceWorkerService); // Ensure update checks
    private readonly toolsService = inject(ToolsService);
    private readonly mediaService = inject(MediaService);
    private readonly navigationService = inject(NavigationService);

    faTimes = faTimes;
    title = 'Sengi';
    readonly floatingColumnActive = signal<boolean | undefined>(undefined);
    readonly tutorialActive = signal<boolean | undefined>(undefined);
    readonly openedMediaEvent = signal<OpenMediaEvent | undefined>(undefined);
    readonly settingsTransferMode = signal<SettingsTransferMode | undefined>(undefined);
    readonly addToListAccount = signal<Account | undefined>(undefined);

    readonly restartNotificationLabel = signal<string | undefined>(undefined);
    readonly restartNotificationAvailable = signal<boolean | undefined>(undefined);
    readonly showRestartNotification = signal<boolean | undefined>(undefined);

    readonly clientUpdateInfo = signal<ElectronUpdateInfo | undefined>(undefined);
    readonly showClientUpdateNotification = signal<boolean | undefined>(undefined);
    readonly clientUpdateAvailable = signal<boolean | undefined>(undefined);

    private authStorageKey: string = 'tempAuth';

    private columnEditorSub: Subscription;
    private openMediaSub: Subscription;
    private settingsTransferSub: Subscription;
    private addToListSub: Subscription;
    private streamSub: Subscription;
    private dragoverSub: Subscription;
    private paramsSub: Subscription;
    private restartNotificationSub: Subscription;
    private clientUpdateSub: Subscription;

    @Select((state) => state.streamsstatemodel.streams) streamElements$: Observable<StreamElement[]>;

    ngOnInit(): void {
        this.paramsSub = this.activatedRoute.queryParams.subscribe((params) => {
            const code = params['code'];
            if (!code) {
                return;
            }

            const appDataWrapper = <CurrentAuthProcess>JSON.parse(localStorage.getItem(this.authStorageKey));
            if (!appDataWrapper) {
                this.notificationService.notify('', 400, 'Something when wrong in the authentication process. Please retry.', true);
                this.router.navigate(['/']);
                return;
            }

            const appInfo = this.getAllSavedApps().filter((x) => x.instance === appDataWrapper.instance)[0];
            if (!appInfo) {
                this.notificationService.notify('', 400, 'Something when wrong in the authentication process. Please retry.', true);
                this.router.navigate(['/']);
                return;
            }

            let usedTokenData: TokenData;
            this.authService
                .getToken(appDataWrapper.instance, appInfo.app.client_id, appInfo.app.client_secret, code, appInfo.app.redirect_uri)
                .then((tokenData: TokenData) => {
                    if (tokenData.refresh_token && !tokenData.created_at) {
                        const nowEpoch = (Date.now() / 1000) | 0;
                        tokenData.created_at = nowEpoch;
                    }

                    usedTokenData = tokenData;

                    return this.mastodonService.retrieveAccountDetails({
                        instance: appDataWrapper.instance,
                        id: '',
                        username: '',
                        order: 0,
                        isSelected: true,
                        token: tokenData,
                    });
                })
                .then((account: Account) => {
                    const username = account.username.toLowerCase();
                    const instance = appDataWrapper.instance.toLowerCase();

                    if (this.isAccountAlreadyPresent(username, instance)) {
                        this.notificationService.notify(null, null, `Account @${username}@${instance} is already registered`, true);
                        this.router.navigate(['/']);
                        return;
                    }

                    const accountInfo = new AccountInfo();
                    accountInfo.username = username;
                    accountInfo.instance = instance;
                    accountInfo.token = usedTokenData;

                    this.store.dispatch([new AddAccount(accountInfo)]).subscribe(() => {
                        localStorage.removeItem(this.authStorageKey);
                        this.router.navigate(['/']);
                    });
                })
                .catch((err: HttpErrorResponse) => {
                    if (err instanceof HttpErrorResponse && err.status === 401 && !usedTokenData) {
                        this.store.dispatch([new RemoveRegisteredApp(appDataWrapper.instance)]);
                        this.notificationService.notify(
                            null,
                            null,
                            'The app registration on this instance is no longer valid, please retry adding your account.',
                            true,
                        );
                    } else {
                        this.notificationService.notifyHttpError(err, null);
                    }
                    this.router.navigate(['/']);
                });
        });

        this.streamSub = this.streamElements$.subscribe((streams: StreamElement[]) => {
            if (streams && streams.length === 0) {
                this.tutorialActive.set(true);
            } else {
                this.tutorialActive.set(false);
            }
        });

        this.columnEditorSub = this.navigationService.activatedPanelSubject.subscribe((event: OpenLeftPanelEvent) => {
            if (event.type === LeftPanelType.Closed) {
                this.floatingColumnActive.set(false);

                this.checkEnhancedTutorial();
            } else {
                this.floatingColumnActive.set(true);
            }
        });

        this.openMediaSub = this.navigationService.activatedMediaSubject.subscribe((openedMediaEvent: OpenMediaEvent) => {
            if (openedMediaEvent) {
                this.openedMediaEvent.set(openedMediaEvent);
                // this.mediaViewerActive = true;
            }
        });

        this.settingsTransferSub = this.navigationService.settingsTransferDialogSubject.subscribe((mode: SettingsTransferMode) => {
            if (mode) {
                this.settingsTransferMode.set(mode);
            }
        });

        this.addToListSub = this.navigationService.addToListDialogSubject.subscribe((account: Account) => {
            if (account) {
                this.addToListAccount.set(account);
            }
        });

        this.dragoverSub = this.dragoverSubject.pipe(debounceTime(1500)).subscribe(() => {
            this.drag.set(false);
        });

        this.restartNotificationSub = this.notificationService.restartNotificationStream.subscribe((label: string) => {
            if (label && !this.showClientUpdateNotification()) {
                this.displayRestartNotification(label);
            }
        });

        this.clientUpdateSub = this.electronUpdateService.clientUpdateStream.subscribe((info: ElectronUpdateInfo) => {
            this.displayClientUpdateNotification(info);
        });

        setTimeout(() => {
            this.electronUpdateService.checkForUpdates().catch((err) => console.error(err));
        }, 1000);
    }

    readonly enhancedTutorialActive = signal<boolean>(false);
    readonly enhancedTutorialVisible = signal<boolean>(false);
    private checkEnhancedTutorial() {
        const enhancedTutorialDesactivated = JSON.parse(localStorage.getItem('tutorial'));
        if (!this.floatingColumnActive() && !this.tutorialActive() && !enhancedTutorialDesactivated) {
            setTimeout(() => {
                this.enhancedTutorialActive.set(true);
                setTimeout(() => {
                    this.enhancedTutorialVisible.set(true);
                }, 100);
            }, 500);
        }
    }

    closeTutorial() {
        localStorage.setItem('tutorial', JSON.stringify(true));

        this.enhancedTutorialVisible.set(false);
        setTimeout(() => {
            this.enhancedTutorialActive.set(false);
        }, 400);
    }

    ngOnDestroy(): void {
        this.streamSub.unsubscribe();
        this.columnEditorSub.unsubscribe();
        this.openMediaSub.unsubscribe();
        this.settingsTransferSub.unsubscribe();
        this.addToListSub.unsubscribe();
        this.dragoverSub.unsubscribe();
        this.paramsSub.unsubscribe();
        this.restartNotificationSub.unsubscribe();
        this.clientUpdateSub.unsubscribe();
    }

    closeMedia() {
        this.openedMediaEvent.set(null);
    }

    closeSettingsTransfer() {
        this.settingsTransferMode.set(undefined);
    }

    closeAddToList() {
        this.addToListAccount.set(undefined);
    }

    private dragoverSubject = new Subject<boolean>();
    readonly drag = signal<boolean>(false);
    dragenter(event): boolean {
        event.stopPropagation();
        event.preventDefault();
        this.drag.set(true);
        return false;
    }
    dragleave(event): boolean {
        event.stopPropagation();
        event.preventDefault();
        this.drag.set(false);
        return false;
    }
    dragover(event): boolean {
        event.stopPropagation();
        event.preventDefault();
        this.dragoverSubject.next(true);
        return false;
    }
    drop(event): boolean {
        event.stopPropagation();
        event.preventDefault();
        this.drag.set(false);

        const files = <File[]>event.dataTransfer.files;
        const selectedAccount = this.toolsService.getSelectedAccounts()[0];
        this.mediaService.uploadMedia(selectedAccount, files);
        return false;
    }

    loadNewVersion(): boolean {
        document.location.reload();
        // this.serviceWorkerService.loadNewAppVersion();
        return false;
    }

    displayRestartNotification(label: string): boolean {
        this.restartNotificationLabel.set(label);
        this.showRestartNotification.set(true);
        setTimeout(() => {
            this.restartNotificationAvailable.set(true);
        }, 200);

        return false;
    }

    closeRestartNotification(): boolean {
        this.restartNotificationAvailable.set(false);
        setTimeout(() => {
            this.showRestartNotification.set(false);
        }, 250);

        return false;
    }

    displayClientUpdateNotification(info: ElectronUpdateInfo): boolean {
        if (this.showRestartNotification()) {
            this.closeRestartNotification();
        }

        this.clientUpdateInfo.set(info);
        this.showClientUpdateNotification.set(true);
        setTimeout(() => {
            this.clientUpdateAvailable.set(true);
        }, 200);

        return false;
    }

    private closeClientUpdateNotification() {
        this.clientUpdateAvailable.set(false);
        setTimeout(() => {
            this.showClientUpdateNotification.set(false);
        }, 250);
    }

    skipClientUpdateVersion(): boolean {
        this.electronUpdateService.skipVersion(this.clientUpdateInfo().newVersion);
        this.closeClientUpdateNotification();
        return false;
    }

    private isAccountAlreadyPresent(username: string, instance: string): boolean {
        const accounts = <AccountInfo[]>this.store.snapshot().registeredaccounts.accounts;
        for (const acc of accounts) {
            if (acc.instance === instance && acc.username == username) {
                return true;
            }
        }
        return false;
    }

    private getAllSavedApps(): AppInfo[] {
        const snapshot = <RegisteredAppsStateModel>this.store.snapshot().registeredapps;
        return snapshot.apps;
    }
}
