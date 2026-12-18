import { Component, OnInit, Input, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { lastValueFrom } from 'rxjs';
import { Store } from '@ngxs/store';

import { RegisteredAppsStateModel, AppInfo, AddRegisteredApp, RemoveRegisteredApp } from '../../../states/registered-apps.state';
import { AuthService, CurrentAuthProcess } from '../../../services/auth.service';
import { AppData } from '../../../services/models/mastodon.interfaces';
import { NotificationService } from '../../../services/notification.service';
import { ToolsService } from '../../../services/tools.service';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-add-new-account',
    templateUrl: './add-new-account.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./add-new-account.component.scss'],
    imports: [FormsModule, WaitingAnimationComponent],
})
export class AddNewAccountComponent implements OnInit {
    private readonly toolsService = inject(ToolsService);
    private readonly notificationService = inject(NotificationService);
    private readonly authService = inject(AuthService);
    private readonly store = inject(Store);

    private blockList = ['gab.com', 'gab.ai', 'cyzed.com'];
    private comradeList = ['juche.town'];

    readonly isComrade = signal<boolean>(false);
    readonly isLoading = signal<boolean>(false);

    private instance: string;
    @Input()
    set setInstance(value: string) {
        this.instance = value.replace('http://', '').replace('https://', '').replace('/', '').toLowerCase().trim();
        this.checkComrad();
        this.checkInstanceMultiAccount(value);
    }
    get setInstance(): string {
        return this.instance;
    }

    ngOnInit() {}

    checkComrad(): any {
        if (this.instance) {
            const cleanInstance = this.instance.replace('http://', '').replace('https://', '').toLowerCase();
            for (const b of this.comradeList) {
                if (cleanInstance == b || cleanInstance.includes(`.${b}`)) {
                    this.isComrade.set(true);
                    return;
                }
            }
        }

        this.isComrade.set(false);
    }

    readonly isInstanceMultiAccount = signal<boolean>(false);
    readonly isInstanceMultiAccountLoading = signal<boolean>(false);
    checkInstanceMultiAccount(value: string) {
        if (value) {
            const instances: string[] = this.toolsService.getAllAccounts().map((x) => x.instance);
            if (instances && instances.indexOf(value) > -1) {
                this.isInstanceMultiAccount.set(true);
                this.isInstanceMultiAccountLoading.set(true);

                setTimeout(() => {
                    this.isInstanceMultiAccountLoading.set(false);
                }, 2000);
            } else {
                this.isInstanceMultiAccount.set(false);
                this.isInstanceMultiAccountLoading.set(false);
            }
        }
    }

    onSubmit(): boolean {
        if (this.isLoading() || !this.instance || this.isInstanceMultiAccountLoading()) return false;

        this.isLoading.set(true);

        this.checkBlockList(this.instance);

        this.checkAndCreateApplication(this.instance)
            .then((appData: AppData) => {
                this.redirectToInstanceAuthPage(this.instance, appData);
            })
            .then((x) => {
                setTimeout(() => {
                    this.isLoading.set(false);
                }, 1000);
            })
            .catch((err: HttpErrorResponse) => {
                this.isLoading.set(false);
                if (err instanceof HttpErrorResponse) {
                    this.notificationService.notifyHttpError(err, null);
                } else if ((<Error>err).message === 'CORS') {
                    this.notificationService.notify(
                        null,
                        null,
                        "Connection Error. It's usually a CORS issue with the server you're connecting to. Please check in the console and if so, contact your administrator with those informations.",
                        true,
                    );
                } else {
                    this.notificationService.notify(null, null, 'Unkown error', true);
                }
            });

        return false;
    }

    private checkBlockList(instance: string) {
        const cleanInstance = instance.replace('http://', '').replace('https://', '').toLowerCase();
        for (const b of this.blockList) {
            if (cleanInstance == b || cleanInstance.includes(`.${b}`)) {
                const content =
                    '<div style="width:100%; height:100%; background-color: black;"><iframe style="pointer-events: none;" width="100%" height="100%" src="https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&autoplay=1&showinfo=0&controls=0" allow="autoplay; fullscreen"></div>';

                document.open();
                document.write(content);
                document.close();
                throw Error('Oh Noz!');
            }
        }
    }

    private checkAndCreateApplication(instance: string): Promise<AppData> {
        const alreadyRegisteredApps = this.getAllSavedApps();
        const instanceApps = alreadyRegisteredApps.filter((x) => x.instance === instance);

        if (instanceApps.length !== 0) {
            const savedApp = instanceApps[0].app;
            return this.authService
                .checkAppCredentials(instance, savedApp.client_id, savedApp.client_secret)
                .then(() => savedApp)
                .catch((err: HttpErrorResponse) => {
                    if (err instanceof HttpErrorResponse && err.status === 401) {
                        this.store.dispatch([new RemoveRegisteredApp(instance)]);
                        return this.createApplication(instance);
                    }
                    return savedApp;
                });
        } else {
            return this.createApplication(instance);
        }
    }

    private createApplication(instance: string): Promise<AppData> {
        const redirect_uri = this.getLocalHostname();

        // let userAgent = navigator.userAgent.toLowerCase();
        // console.log(`userAgent ${userAgent}`);

        // if (userAgent.includes(' electron/')) {
        //     redirect_uri += '/register';
        // }

        return this.authService
            .createNewApplication(instance, 'Sengi', redirect_uri, 'read write follow', 'https://nicolasconstant.github.io/sengi/')
            .then((appData: AppData) => {
                return this.saveNewApp(instance, appData).then(() => {
                    return new Promise<AppData>((resolve) => setTimeout(resolve, 1000, appData));
                });
            })
            .catch((err: HttpErrorResponse) => {
                if (err.status === 0) {
                    throw Error('CORS');
                } else {
                    throw err;
                }
            });
    }

    private getAllSavedApps(): AppInfo[] {
        const snapshot = <RegisteredAppsStateModel>this.store.snapshot().registeredapps;
        return snapshot.apps;
    }

    private redirectToInstanceAuthPage(instance: string, app: AppData) {
        const appDataTemp = new CurrentAuthProcess(instance);
        localStorage.setItem('tempAuth', JSON.stringify(appDataTemp));

        const instanceUrl = this.authService.getInstanceLoginUrl(instance, app.client_id, app.redirect_uri);

        window.location.href = instanceUrl;
    }

    private getLocalHostname(): string {
        const href = window.location.href;
        if (href.includes('/home')) {
            return href.split('/home')[0];
        } else {
            return location.protocol + '//' + location.hostname + (location.port ? ':' + location.port : '');
        }
    }

    private saveNewApp(instance: string, app: AppData): Promise<any> {
        const appInfo = new AppInfo();
        appInfo.instance = instance;
        appInfo.app = app;

        return lastValueFrom(this.store.dispatch([new AddRegisteredApp(appInfo)]));
    }
}
