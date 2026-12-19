import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { CdkDragDrop, moveItemInArray, CdkDropList, CdkDrag } from '@angular/cdk/drag-drop';
import { Subscription, Observable } from 'rxjs';
import { Store } from '@ngxs/store';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faPlus, faCog, faSearch, faArrowsAltV } from '@fortawesome/free-solid-svg-icons';
import { faCommentAlt, faCalendarAlt } from '@fortawesome/free-regular-svg-icons';
import { HotkeysService, Hotkey } from 'angular2-hotkeys';

import { AccountWrapper } from '../../models/account.models';
import { AccountInfo, ReorderAccounts, SelectAccount } from '../../states/accounts.state';
import { NavigationService, LeftPanelType } from '../../services/navigation.service';
import { UserNotificationService, UserNotification } from '../../services/user-notification.service';
import { ToolsService } from '../../services/tools.service';
import { ScheduledStatusService, ScheduledStatusNotification } from '../../services/scheduled-status.service';
import { SettingsService } from '../../services/settings.service';
import { AccountIconComponent } from './account-icon/account-icon.component';

@Component({
    selector: 'app-left-side-bar',
    templateUrl: './left-side-bar.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./left-side-bar.component.scss'],
    imports: [FaIconComponent, AccountIconComponent, CdkDropList, CdkDrag, NgClass],
})
export class LeftSideBarComponent implements OnInit, OnDestroy {
    private readonly settingsService = inject(SettingsService);
    private readonly hotkeysService = inject(HotkeysService);
    private readonly scheduledStatusService = inject(ScheduledStatusService);
    private readonly toolsService = inject(ToolsService);
    private readonly userNotificationService = inject(UserNotificationService);
    private readonly navigationService = inject(NavigationService);
    private readonly store = inject(Store);

    faCommentAlt = faCommentAlt;
    faSearch = faSearch;
    faPlus = faPlus;
    faCog = faCog;
    faCalendarAlt = faCalendarAlt;
    faArrowsAltV = faArrowsAltV;

    readonly accounts = signal<AccountWithNotificationWrapper[]>([]);
    readonly hasAccounts = signal<boolean>(false);
    readonly hasScheduledStatuses = signal<boolean>(false);
    private accounts$: Observable<AccountInfo[]>;

    private accountSub: Subscription;
    private scheduledSub: Subscription;
    private notificationSub: Subscription;
    private draggableIconMenuSub: Subscription;

    constructor() {
        this.accounts$ = this.store.select((state) => state.registeredaccounts.accounts);

        this.hotkeysService.add(
            new Hotkey('n', (event: KeyboardEvent): boolean => {
                this.createNewStatus();
                return false;
            }),
        );

        this.hotkeysService.add(
            new Hotkey('s', (event: KeyboardEvent): boolean => {
                this.openSearch();
                return false;
            }),
        );

        this.hotkeysService.add(
            new Hotkey('a', (event: KeyboardEvent): boolean => {
                this.addNewAccount();
                return false;
            }),
        );

        this.hotkeysService.add(
            new Hotkey('c', (event: KeyboardEvent): boolean => {
                this.navigationService.openPanel(LeftPanelType.Closed);
                return false;
            }),
        );

        this.hotkeysService.add(
            new Hotkey('escape', (event: KeyboardEvent): boolean => {
                this.navigationService.openPanel(LeftPanelType.Closed);
                return false;
            }),
        );

        this.hotkeysService.add(
            new Hotkey('ctrl+up', (event: KeyboardEvent): boolean => {
                this.selectPreviousAccount();
                return false;
            }),
        );

        this.hotkeysService.add(
            new Hotkey('ctrl+down', (event: KeyboardEvent): boolean => {
                this.selectNextAccount();
                return false;
            }),
        );
    }

    private selectPreviousAccount() {
        const accounts = <AccountInfo[]>this.store.snapshot().registeredaccounts.accounts;
        const selectedAccount = accounts.find((x) => x.isSelected);
        const selectedIndex = accounts.indexOf(selectedAccount);

        if (selectedIndex > 0) {
            const previousAccount = accounts[selectedIndex - 1];
            this.store.dispatch([new SelectAccount(previousAccount)]);
        }
    }

    private selectNextAccount() {
        const accounts = <AccountInfo[]>this.store.snapshot().registeredaccounts.accounts;
        const selectedAccount = accounts.find((x) => x.isSelected);
        const selectedIndex = accounts.indexOf(selectedAccount);

        if (selectedIndex < accounts.length - 1) {
            const nextAccount = accounts[selectedIndex + 1];
            this.store.dispatch([new SelectAccount(nextAccount)]);
        }
    }

    readonly iconMenuIsDraggable = signal(false);

    ngOnInit() {
        this.draggableIconMenuSub = this.navigationService.enableDraggableIconMenu.subscribe((x) => {
            this.iconMenuIsDraggable.set(x);
        });

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            if (accounts) {
                //Update and Add
                for (const acc of accounts) {
                    const previousAcc = this.accounts().find((x) => x.info.id === acc.id);
                    if (previousAcc) {
                        this.accounts.update((arr) =>
                            arr.map((x) => (x.info.id === acc.id ? { ...x, info: { ...x.info, isSelected: acc.isSelected } } : x)),
                        );
                    } else {
                        const accWrapper = new AccountWithNotificationWrapper();
                        accWrapper.info = acc;

                        this.accounts.update((arr) => [...arr, accWrapper]);

                        const avatarNotFoundImage = 'assets/img/avatar-not-found.png';
                        this.toolsService
                            .getAvatar(acc)
                            .then((avatar: string) => {
                                const resolvedAvatar = avatar ? avatar : avatarNotFoundImage;
                                this.accounts.update((arr) =>
                                    arr.map((x) => (x.info.id === acc.id ? { ...x, avatar: resolvedAvatar } : x)),
                                );
                            })
                            .catch((err) => {
                                console.error(err);
                                this.accounts.update((arr) =>
                                    arr.map((x) => (x.info.id === acc.id ? { ...x, avatar: avatarNotFoundImage } : x)),
                                );
                            });
                    }
                }

                //Delete
                const deletedAccounts = this.accounts().filter((x) => accounts.findIndex((y) => y.id === x.info.id) === -1);
                for (const delAcc of deletedAccounts) {
                    this.accounts.update((arr) => arr.filter((x) => x.info.id !== delAcc.info.id));
                }

                this.hasAccounts.set(this.accounts().length > 0);
            }
        });

        this.notificationSub = this.userNotificationService.userNotifications.subscribe((notifications: UserNotification[]) => {
            const settings = this.settingsService.getSettings();
            notifications.forEach((notification: UserNotification) => {
                const acc = this.accounts().find((x) => x.info.id === notification.account.id);

                if (acc) {
                    const accSettings = settings.accountSettings.find((x) => x.accountId === acc.info.id);
                    if (!settings.disableAvatarNotifications && !accSettings.disableAvatarNotifications) {
                        this.accounts.update((arr) =>
                            arr.map((x) =>
                                x.info.id === acc.info.id
                                    ? { ...x, hasActivityNotifications: notification.hasNewMentions || notification.hasNewNotifications }
                                    : x,
                            ),
                        );
                    }
                }
            });
        });

        this.scheduledSub = this.scheduledStatusService.scheduledStatuses.subscribe((notifications: ScheduledStatusNotification[]) => {
            const statuses = [];
            notifications.forEach((n) => {
                n.statuses.forEach((x) => {
                    statuses.push(x);
                });
            });

            this.hasScheduledStatuses.set(statuses.length > 0);
        });
    }

    ngOnDestroy(): void {
        this.accountSub.unsubscribe();
        this.notificationSub.unsubscribe();
        this.scheduledSub.unsubscribe();
        this.draggableIconMenuSub.unsubscribe();
    }

    onDrop(event: CdkDragDrop<AccountWithNotificationWrapper[]>) {
        if (event.previousContainer === event.container) {
            const data = [...event.container.data];
            moveItemInArray(data, event.previousIndex, event.currentIndex);
            this.accounts.set(data);

            this.store.dispatch([new ReorderAccounts(this.accounts().map((x) => x.info))]);
        }
    }

    onToogleAccountNotify(acc: AccountWrapper) {
        this.store.dispatch([new SelectAccount(acc.info)]);
    }

    onOpenMenuNotify(acc: AccountWrapper) {
        this.navigationService.openColumnEditor(acc);
    }

    createNewStatus(): boolean {
        this.navigationService.openPanel(LeftPanelType.CreateNewStatus);
        return false;
    }

    openSearch(): boolean {
        this.navigationService.openPanel(LeftPanelType.Search);
        return false;
    }

    addNewAccount(): boolean {
        this.navigationService.openPanel(LeftPanelType.AddNewAccount);
        return false;
    }

    openSettings(): boolean {
        this.navigationService.openPanel(LeftPanelType.Settings);
        return false;
    }

    openScheduledStatuses(): boolean {
        this.navigationService.openPanel(LeftPanelType.ScheduledStatuses);
        return false;
    }
}

export class AccountWithNotificationWrapper extends AccountWrapper {
    hasActivityNotifications: boolean;
}
