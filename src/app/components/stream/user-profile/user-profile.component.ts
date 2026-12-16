import {
    Component,
    Input,
    ElementRef,
    ChangeDetectionStrategy,
    inject,
    input,
    output,
    viewChild,
    EventEmitter,
    signal,
    OnInit,
    OnDestroy,
} from '@angular/core';
import { NgStyle, NgClass } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faUser, faHourglassHalf, faUserCheck, faExclamationTriangle, faLink, faLock } from '@fortawesome/free-solid-svg-icons';
import { faUser as faUserRegular } from '@fortawesome/free-regular-svg-icons';
import { Observable, Subscription } from 'rxjs';
import { Store } from '@ngxs/store';

import { Account, Status, Relationship, Attachment } from '../../../services/models/mastodon.interfaces';
import { MastodonWrapperService } from '../../../services/mastodon-wrapper.service';
import { ToolsService, OpenThreadEvent, InstanceType } from '../../../services/tools.service';
import { NotificationService } from '../../../services/notification.service';
import { AccountInfo } from '../../../states/accounts.state';
import { StatusWrapper, OpenMediaEvent } from '../../../models/common.model';
import { EmojiConverter, EmojiTypeEnum } from '../../../tools/emoji.tools';
import { scrollToTopAnimated } from '../../../tools/scroll.tools';
import { NavigationService } from '../../../services/navigation.service';
import { BrowseBase } from '../../common/browse-base';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';
import { StatusUserContextMenuComponent } from '../status/action-bar/status-user-context-menu/status-user-context-menu.component';
import { DatabindedTextComponent } from '../status/databinded-text/databinded-text.component';
import { StatusComponent } from '../status/status.component';
import { AttachementImageComponent } from '../status/attachements/attachement-image/attachement-image.component';
import { AccountEmojiPipe } from '../../../pipes/account-emoji.pipe';

@Component({
    selector: 'app-user-profile',
    templateUrl: './user-profile.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./user-profile.component.scss'],
    imports: [
        NgStyle,
        FaIconComponent,
        WaitingAnimationComponent,
        StatusUserContextMenuComponent,
        NgClass,
        DatabindedTextComponent,
        StatusComponent,
        AttachementImageComponent,
        AccountEmojiPipe,
    ],
})
export class UserProfileComponent extends BrowseBase implements OnInit, OnDestroy {
    private readonly store = inject(Store);
    private readonly navigationService = inject(NavigationService);
    private readonly notificationService = inject(NotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly toolsService = inject(ToolsService);

    private emojiConverter = new EmojiConverter();

    faUser = faUser;
    faUserRegular = faUserRegular;
    faHourglassHalf = faHourglassHalf;
    faUserCheck = faUserCheck;
    faExclamationTriangle = faExclamationTriangle;
    faLink = faLink;
    faLock = faLock;

    readonly displayedAccount = signal<Account | undefined>(undefined);
    readonly hasNote = signal<boolean>(false);

    readonly note = signal<string | undefined>(undefined);

    readonly isLoading = signal<boolean>(false);
    readonly loadingRelationShip = signal(false);
    readonly relationShipError = signal(false);
    readonly showFloatingHeader = signal(false);
    readonly showFloatingStatusMenu = signal(false);

    private maxReached = false;
    private maxId: string;
    readonly statusLoading = signal<boolean>(false);
    error: string;

    readonly relationship = signal<Relationship | undefined>(undefined);
    readonly statuses = signal<StatusWrapper[]>([]);
    readonly pinnedStatuses = signal<StatusWrapper[]>([]);

    profileSection: 'fields' | 'choices' | 'hashtags' = 'fields';
    statusSection: 'status' | 'replies' | 'media' = 'status';

    private lastAccountName: string;

    private currentlyUsedAccount: AccountInfo;
    private accounts$: Observable<AccountInfo[]>;
    private accountSub: Subscription;
    private deleteStatusSubscription: Subscription;
    private refreshSubscription: Subscription;
    private goToTopSubscription: Subscription;

    public readonly statustream = viewChild<ElementRef>('statusstream');
    public readonly profilestatuses = viewChild<ElementRef>('profilestatuses');

    readonly refreshEventEmitter = input<EventEmitter<any>>(undefined);
    readonly goToTopEventEmitter = input<EventEmitter<any>>(undefined);

    @Input()
    set currentAccount(accountName: string) {
        this.load(accountName);
    }

    constructor() {
        super();
        this.accounts$ = this.store.select((state) => state.registeredaccounts.accounts);
    }

    ngOnInit() {
        const refreshEventEmitter = this.refreshEventEmitter();
        if (refreshEventEmitter) {
            this.refreshSubscription = refreshEventEmitter.subscribe(() => {
                this.refresh();
            });
        }

        const goToTopEventEmitter = this.goToTopEventEmitter();
        if (goToTopEventEmitter) {
            this.goToTopSubscription = goToTopEventEmitter.subscribe(() => {
                this.goToTop();
            });
        }

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            if (this.displayedAccount()) {
                const userAccount = accounts.filter((x) => x.isSelected)[0];

                this.loadingRelationShip.set(true);
                this.relationShipError.set(false);
                this.toolsService
                    .findAccount(userAccount, this.lastAccountName)
                    .then((account: Account) => {
                        if (!account) throw Error(`Could not find ${this.lastAccountName}`);

                        return this.getFollowStatus(userAccount, account);
                    })
                    .catch((err) => {
                        console.error(err);
                        this.relationShipError.set(true);
                    })
                    .then(() => {
                        this.loadingRelationShip.set(false);
                    });
            }
        });

        this.deleteStatusSubscription = this.notificationService.deletedStatusStream.subscribe((status: StatusWrapper) => {
            if (status) {
                this.statuses.update((arr) =>
                    arr.filter((x) => {
                        return !(
                            x.status.url.replace('https://', '').split('/')[0] === status.provider.instance &&
                            x.status.id === status.status.id
                        );
                    }),
                );
            }
        });
    }

    ngOnDestroy() {
        if (this.accountSub) this.accountSub.unsubscribe();
        if (this.deleteStatusSubscription) this.deleteStatusSubscription.unsubscribe();
        if (this.refreshSubscription) this.refreshSubscription.unsubscribe();
        if (this.goToTopSubscription) this.goToTopSubscription.unsubscribe();
    }

    goToTop(): any {
        const stream = this.statustream().nativeElement as HTMLElement;
        setTimeout(() => {
            scrollToTopAnimated(stream);
        }, 0);
    }

    private load(accountName: string) {
        this.statuses.set([]);
        this.pinnedStatuses.set([]);

        this.displayedAccount.set(null);
        this.isLoading.set(true);
        this.showFloatingHeader.set(false);
        this.isSwitchingSection.set(false);

        this.lastAccountName = accountName;
        this.currentlyUsedAccount = this.toolsService.getSelectedAccounts()[0];

        return this.toolsService
            .findAccount(this.currentlyUsedAccount, this.lastAccountName)
            .then((account: Account) => {
                this.isLoading.set(false);
                this.statusLoading.set(true);

                if (!account) throw Error(`Could not find ${this.lastAccountName}`);

                this.displayedAccount.set(this.fixPleromaFieldsUrl(account));
                this.hasNote.set(account && account.note && account.note !== '<p></p>');
                if (this.hasNote()) {
                    this.note.set(this.emojiConverter.applyEmojis(account.emojis, account.note, EmojiTypeEnum.medium));
                }

                const displayed = this.displayedAccount()!;
                const getFollowStatusPromise = this.getFollowStatus(this.currentlyUsedAccount, displayed);
                const getStatusesPromise = this.getStatuses(this.currentlyUsedAccount, displayed, false, true, null);
                const getPinnedStatusesPromise = this.getPinnedStatuses(this.currentlyUsedAccount, displayed);

                return Promise.all([getFollowStatusPromise, getStatusesPromise, getPinnedStatusesPromise]);
            })
            .catch((err: HttpErrorResponse) => {
                console.error(err);
            })
            .then(() => {
                this.isLoading.set(false);
                this.statusLoading.set(false);
            });
    }

    private fixPleromaFieldsUrl(acc: Account): Account {
        if (acc.fields) {
            acc.fields.forEach((f) => {
                if (f.value.includes('<a href="') && !f.value.includes('target="_blank"')) {
                    f.value = f.value.replace('<a href="', '<a target="_blank" href="');
                }
            });
        }

        return acc;
    }

    private getPinnedStatuses(userAccount: AccountInfo, account: Account): Promise<void> {
        return this.mastodonService
            .getAccountStatuses(userAccount, account.id, false, true, false, null, null, 20)
            .then((statuses: Status[]) => {
                for (const status of statuses) {
                    status.pinned = true;
                    const cwPolicy = this.toolsService.checkContentWarning(status);
                    const wrapper = new StatusWrapper(cwPolicy.status, userAccount, cwPolicy.applyCw, cwPolicy.hide);
                    this.pinnedStatuses.update((arr) => [...arr, wrapper]);
                }
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, userAccount);
            });
    }

    private getStatuses(
        userAccount: AccountInfo,
        account: Account,
        onlyMedia: boolean,
        excludeReplies: boolean,
        maxId: string,
    ): Promise<void> {
        this.statusLoading.set(true);

        return this.mastodonService
            .getAccountStatuses(userAccount, account.id, onlyMedia, false, excludeReplies, maxId, null, 40)
            .then((statuses: Status[]) => {
                this.loadStatus(userAccount, statuses);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, userAccount);
            })
            .then(() => {
                this.statusLoading.set(false);
            });
    }

    private getFollowStatus(userAccount: AccountInfo, account: Account): Promise<void> {
        this.loadingRelationShip.set(true);
        return this.mastodonService
            .getRelationships(userAccount, [account])
            .then((result: Relationship[]) => {
                this.relationship.set(result.filter((x) => x.id === account.id)[0]);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, userAccount);
            })
            .then(() => {
                this.loadingRelationShip.set(false);
            });
    }

    showAvatar(avatarUrl: string): boolean {
        const att: Attachment = {
            id: '',
            type: 'image',
            remote_url: avatarUrl,
            preview_url: avatarUrl,
            url: avatarUrl,
            meta: null,
            text_url: '',
            description: '',
            pleroma: null,
        };
        this.navigationService.openMedia({
            selectedIndex: 0,
            attachments: [att],
            iframe: null,
        });

        return false;
    }

    refresh(): any {
        this.showFloatingHeader.set(false);
        this.showFloatingStatusMenu.set(false);
        this.load(this.lastAccountName);
    }

    relationshipChanged(relationship: Relationship) {
        this.relationship.set(relationship);
    }

    browseAccount(accountName: string): void {
        if (accountName === this.toolsService.getAccountFullHandle(this.displayedAccount())) return;

        this.browseAccountEvent.emit(accountName);
    }

    openMigratedAccount(account: Account): boolean {
        const handle = this.toolsService.getAccountFullHandle(account);
        this.browseAccount(handle);
        return false;
    }

    follow(): boolean {
        this.loadingRelationShip.set(true);

        const userAccount = this.toolsService.getSelectedAccounts()[0];

        let foundAccountToFollow: Account;
        this.toolsService
            .findAccount(userAccount, this.lastAccountName)
            .then((account: Account) => {
                foundAccountToFollow = account;
                return this.mastodonService.follow(userAccount, account);
            })
            .then((relationship: Relationship) => {
                this.relationship.set(relationship);
            })
            .then(async () => {
                // Double check for pleroma users
                const instanceInfo = await this.toolsService.getInstanceInfo(userAccount);
                if (instanceInfo.type === InstanceType.Pleroma || instanceInfo.type === InstanceType.Akkoma) {
                    await new Promise((resolve) => setTimeout(resolve, 1000));

                    const relationships = await this.mastodonService.getRelationships(userAccount, [foundAccountToFollow]);
                    const relationship = relationships.find((x) => x.id === foundAccountToFollow.id);
                    if (relationship) {
                        this.relationship.set(relationship);
                    }
                }
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, userAccount);
            })
            .then(() => {
                this.loadingRelationShip.set(false);
            });
        return false;
    }

    unfollow(): boolean {
        this.loadingRelationShip.set(true);

        const userAccount = this.toolsService.getSelectedAccounts()[0];
        this.toolsService
            .findAccount(userAccount, this.lastAccountName)
            .then((account: Account) => {
                return this.mastodonService.unfollow(userAccount, account);
            })
            .then((relationship: Relationship) => {
                this.relationship.set(relationship);
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, userAccount);
            })
            .then(() => {
                this.loadingRelationShip.set(false);
            });
        return false;
    }

    onScroll() {
        const element = this.statustream().nativeElement as HTMLElement;
        const atBottom = element.scrollHeight <= element.clientHeight + element.scrollTop + 1000;

        if (element.scrollTop > 135) {
            this.showFloatingHeader.set(true);
        } else {
            this.showFloatingHeader.set(false);
        }

        const profilestatuses = this.profilestatuses();
        if (profilestatuses) {
            const menuPosition = element.scrollHeight - profilestatuses.nativeElement.offsetHeight - 30 - 31;
            if (element.scrollTop > menuPosition) {
                this.showFloatingStatusMenu.set(true);
            } else {
                this.showFloatingStatusMenu.set(false);
            }
        }

        if (atBottom) {
            this.scrolledToBottom();
        }
    }

    private scrolledToBottom() {
        if (this.statusLoading() || this.maxReached || !this.displayedAccount()) return;

        const onlyMedia = this.statusSection === 'media';
        const excludeReplies = this.statusSection === 'status';

        this.getStatuses(this.currentlyUsedAccount, this.displayedAccount()!, onlyMedia, excludeReplies, this.maxId);
    }

    private loadStatus(userAccount: AccountInfo, statuses: Status[]) {
        if (statuses.length === 0) {
            this.maxReached = true;
            return;
        }

        for (const status of statuses) {
            const cwPolicy = this.toolsService.checkContentWarning(status);
            const wrapper = new StatusWrapper(cwPolicy.status, userAccount, cwPolicy.applyCw, cwPolicy.hide);
            this.statuses.update((arr) => [...arr, wrapper]);
        }

        const allStatuses = this.statuses();
        this.maxId = allStatuses[allStatuses.length - 1].status.id;
    }

    openAccount(): boolean {
        window.open(this.displayedAccount()!.url, '_blank');
        return false;
    }

    switchProfileSection(section: 'fields' | 'choices' | 'hashtags'): boolean {
        this.profileSection = section;
        return false;
    }

    readonly isSwitchingSection = signal<boolean>(false);
    switchStatusSection(section: 'status' | 'replies' | 'media'): boolean {
        this.isSwitchingSection.set(true);

        this.statusSection = section;
        this.statuses.set([]);
        this.maxId = null;

        // this.showFloatingHeader = false;
        // this.showFloatingStatusMenu = false;

        let promise: Promise<any>;
        const account = this.displayedAccount()!;
        switch (section) {
            case 'status':
                promise = this.getStatuses(this.currentlyUsedAccount, account, false, true, this.maxId);
                break;
            case 'replies':
                promise = this.getStatuses(this.currentlyUsedAccount, account, false, false, this.maxId);
                break;
            case 'media':
                promise = this.getStatuses(this.currentlyUsedAccount, account, true, true, this.maxId);
                break;
        }
        if (promise) {
            promise
                .catch((err) => {})
                .then(() => {
                    this.isSwitchingSection.set(false);
                });
        } else {
            this.isSwitchingSection.set(false);
        }

        if (this.showFloatingStatusMenu()) {
            setTimeout(() => {
                const element = this.statustream().nativeElement as HTMLElement;
                const menuPosition = element.scrollHeight - this.profilestatuses().nativeElement.offsetHeight - 30 - 29;
                element.scrollTop = menuPosition;
            }, 0);
        }

        return false;
    }

    openAttachment(attachment: Attachment): boolean {
        const openMediaEvent = new OpenMediaEvent(0, [attachment], null);
        this.navigationService.openMedia(openMediaEvent);
        return false;
    }

    readonly browseFollowsEvent = output<string>();
    readonly browseFollowersEvent = output<string>();

    browseFollows(): boolean {
        const accountName = this.toolsService.getAccountFullHandle(this.displayedAccount()!);
        this.browseFollowsEvent.emit(accountName);
        return false;
    }

    browseFollowers(): boolean {
        const accountName = this.toolsService.getAccountFullHandle(this.displayedAccount()!);
        this.browseFollowersEvent.emit(accountName);
        return false;
    }
}
