import { Component, Input, ChangeDetectionStrategy, inject, viewChild, signal, OnInit, OnDestroy } from '@angular/core';
import { NgClass } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faAt, faUserPlus } from '@fortawesome/free-solid-svg-icons';
import { faBell, faEnvelope, faUser, faStar, faBookmark } from '@fortawesome/free-regular-svg-icons';
import { Subscription } from 'rxjs';

import { AccountWrapper } from '../../../models/account.models';
import { UserNotificationService, UserNotification } from '../../../services/user-notification.service';
import { OpenThreadEvent, ToolsService, InstanceInfo } from '../../../services/tools.service';
import { MastodonWrapperService } from '../../../services/mastodon-wrapper.service';
import { Account } from '../../../services/models/mastodon.interfaces';
import { NotificationService } from '../../../services/notification.service';
import { AccountInfo } from '../../../states/accounts.state';
import { BookmarksComponent } from './bookmarks/bookmarks.component';
import { NotificationsComponent } from './notifications/notifications.component';
import { MentionsComponent } from './mentions/mentions.component';
import { DirectMessagesComponent } from './direct-messages/direct-messages.component';
import { FavoritesComponent } from './favorites/favorites.component';
import { BrowseBase } from '../../common/browse-base';
import { SettingsService } from '../../../services/settings.service';
import { MyAccountComponent } from './my-account/my-account.component';

@Component({
    selector: 'app-manage-account',
    templateUrl: './manage-account.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./manage-account.component.scss'],
    imports: [
        NgClass,
        FaIconComponent,
        BookmarksComponent,
        DirectMessagesComponent,
        FavoritesComponent,
        MentionsComponent,
        MyAccountComponent,
        NotificationsComponent,
    ],
})
export class ManageAccountComponent extends BrowseBase implements OnInit, OnDestroy {
    private readonly settingsService = inject(SettingsService);
    private readonly toolsService = inject(ToolsService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly notificationService = inject(NotificationService);
    private readonly userNotificationService = inject(UserNotificationService);

    faAt = faAt;
    faBell = faBell;
    faEnvelope = faEnvelope;
    faUser = faUser;
    faStar = faStar;
    faUserPlus = faUserPlus;
    faBookmark = faBookmark;

    readonly subPanel = signal<'account' | 'notifications' | 'mentions' | 'dm' | 'favorites' | 'bookmarks'>('account');
    readonly hasNotifications = signal<boolean>(false);
    readonly hasMentions = signal<boolean>(false);
    readonly isBookmarksAvailable = signal<boolean>(false);

    readonly userAccount = signal<Account | undefined>(undefined);

    @Input()
    set account(acc: AccountWrapper) {
        this._account = acc;
        this.checkIfBookmarksAreAvailable();
        this.checkNotifications();
        this.getUserUrl(acc.info);
    }
    get account(): AccountWrapper {
        return this._account;
    }

    private userNotificationServiceSub: Subscription;
    private _account: AccountWrapper;

    ngOnInit() {}

    ngOnDestroy(): void {
        this.userNotificationServiceSub.unsubscribe();
    }

    private checkIfBookmarksAreAvailable() {
        this.toolsService
            .isBookmarksAreAvailable(this.account.info)
            .then((isAvailable: boolean) => {
                this.isBookmarksAvailable.set(isAvailable);
            })
            .catch((err) => {
                this.isBookmarksAvailable.set(false);
            });
    }

    private getUserUrl(account: AccountInfo) {
        this.mastodonService
            .retrieveAccountDetails(this.account.info)
            .then((acc: Account) => {
                this.userAccount.set(acc);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, this.account.info);
            });
    }

    private checkNotifications() {
        if (this.userNotificationServiceSub) {
            this.userNotificationServiceSub.unsubscribe();
        }

        this.userNotificationServiceSub = this.userNotificationService.userNotifications.subscribe(
            (userNotifications: UserNotification[]) => {
                const userNotification = userNotifications.find((x) => x.account.id === this.account.info.id);
                if (userNotification) {
                    const settings = this.settingsService.getSettings();
                    const accSettings = this.settingsService.getAccountSettings(this.account.info);

                    if (!settings.disableAvatarNotifications && !accSettings.disableAvatarNotifications) {
                        this.hasNotifications.set(userNotification.hasNewNotifications);
                        this.hasMentions.set(userNotification.hasNewMentions);
                    }
                }
            },
        );

        const current = this.userNotificationService.userNotifications.value;
        const userNotification = current.find((x) => x.account.id === this.account.info.id);
        if (userNotification) {
            const settings = this.settingsService.getSettings();
            const accSettings = this.settingsService.getAccountSettings(this.account.info);

            if (!settings.disableAutofocus && !settings.disableAvatarNotifications && !accSettings.disableAvatarNotifications) {
                if (userNotification.hasNewNotifications) {
                    this.loadSubPanel('notifications');
                } else if (userNotification.hasNewMentions) {
                    this.loadSubPanel('mentions');
                }
            }
        }
    }

    readonly bookmarksComp = viewChild<BookmarksComponent>('bookmarks');
    readonly notificationsComp = viewChild<NotificationsComponent>('notifications');
    readonly mentionsComp = viewChild<MentionsComponent>('mentions');
    readonly dmComp = viewChild<DirectMessagesComponent>('dm');
    readonly favoritesComp = viewChild<FavoritesComponent>('favorites');

    loadSubPanel(subpanel: 'account' | 'notifications' | 'mentions' | 'dm' | 'favorites' | 'bookmarks'): boolean {
        if (this.subPanel() === subpanel) {
            switch (subpanel) {
                case 'bookmarks':
                    this.bookmarksComp().applyGoToTop();
                    break;
                case 'notifications':
                    this.notificationsComp().applyGoToTop();
                    break;
                case 'mentions':
                    this.mentionsComp().applyGoToTop();
                    break;
                case 'dm':
                    this.dmComp().applyGoToTop();
                    break;
                case 'favorites':
                    this.favoritesComp().applyGoToTop();
                    break;
            }
        }

        this.subPanel.set(subpanel);

        return false;
    }

    browseLocalAccount(): boolean {
        const accountName = `@${this.account.info.username}@${this.account.info.instance}`;
        this.browseAccountEvent.emit(accountName);
        return false;
    }

    openLocalAccount(): boolean {
        window.open(this.userAccount()!.url, '_blank');
        return false;
    }
}
