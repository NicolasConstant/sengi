import {
    Component,
    OnInit,
    Input,
    OnDestroy,
    ElementRef,
    ChangeDetectionStrategy,
    inject,
    input,
    output,
    viewChild,
    EventEmitter,
    signal,
} from '@angular/core';
import { Subscription, Observable } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

import { MastodonWrapperService } from '../../../services/mastodon-wrapper.service';
import { ToolsService } from '../../../services/tools.service';
import { Account } from '../../../services/models/mastodon.interfaces';
import { NotificationService } from '../../../services/notification.service';
import { FollowingResult } from '../../../services/mastodon.service';
import { scrollToTopAnimated } from '../../../tools/scroll.tools';
import { AccountComponent } from '../../common/account/account.component';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-user-follows',
    templateUrl: './user-follows.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./user-follows.component.scss'],
    imports: [AccountComponent, WaitingAnimationComponent],
})
export class UserFollowsComponent implements OnInit, OnDestroy {
    private readonly notificationService = inject(NotificationService);
    private readonly toolsService = inject(ToolsService);
    private readonly mastodonService = inject(MastodonWrapperService);

    private _type: 'follows' | 'followers';
    private _currentAccount: string;

    private maxId: string;
    readonly isLoading = signal(true);
    readonly accounts = signal<Account[]>([]);

    @Input('type')
    set setType(type: 'follows' | 'followers') {
        this._type = type;
        this.load(this._type, this._currentAccount);
    }
    get setType(): 'follows' | 'followers' {
        return this._type;
    }

    @Input()
    set currentAccount(accountName: string) {
        this._currentAccount = accountName;
        this.load(this._type, this._currentAccount);
    }
    get currentAccount(): string {
        return this._currentAccount;
    }

    readonly refreshEventEmitter = input<EventEmitter<any>>(undefined);
    readonly goToTopEventEmitter = input<EventEmitter<any>>(undefined);

    readonly browseAccountEvent = output<string>();

    public readonly accountslist = viewChild<ElementRef>('accountslist');

    private refreshSubscription: Subscription;
    private goToTopSubscription: Subscription;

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
    }

    ngOnDestroy(): void {
        if (this.refreshSubscription) this.refreshSubscription.unsubscribe();
        if (this.goToTopSubscription) this.goToTopSubscription.unsubscribe();
        // if (this.accountSub) this.accountSub.unsubscribe();
    }

    private load(type: 'follows' | 'followers', accountName: string) {
        if (type && accountName) {
            this.accounts.set([]);
            this.isLoading.set(true);

            const currentAccount = this.toolsService.getSelectedAccounts()[0];
            this.toolsService
                .findAccount(currentAccount, accountName)
                .then((acc: Account) => {
                    if (type === 'followers') {
                        return this.mastodonService.getFollowers(currentAccount, acc.id, null, null);
                    } else if (type === 'follows') {
                        return this.mastodonService.getFollowing(currentAccount, acc.id, null, null);
                    } else {
                        throw Error('not implemented');
                    }
                })
                .then((result: FollowingResult) => {
                    this.maxId = result.maxId;
                    this.accounts.set(result.follows);
                })
                .catch((err) => {
                    this.notificationService.notifyHttpError(err, currentAccount);
                })
                .then(() => {
                    this.isLoading.set(false);
                });
        }
    }

    private scrolledToBottom() {
        if (this.isLoading() || this.maxReached || this.scrolledErrorOccured || this.accounts().length === 0) return;

        this.isLoading.set(true);
        this.isProcessingInfiniteScroll = true;

        const currentAccount = this.toolsService.getSelectedAccounts()[0];
        this.toolsService
            .findAccount(currentAccount, this._currentAccount)
            .then((acc: Account) => {
                if (this._type === 'followers') {
                    return this.mastodonService.getFollowers(currentAccount, acc.id, this.maxId, null);
                } else if (this._type === 'follows') {
                    return this.mastodonService.getFollowing(currentAccount, acc.id, this.maxId, null);
                } else {
                    throw Error('not implemented');
                }
            })
            .then((result: FollowingResult) => {
                if (!result) return;

                const accounts = result.follows;

                if (!accounts || accounts.length === 0 || this.maxReached) {
                    this.maxReached = true;
                    return;
                }

                for (const a of accounts) {
                    this.accounts.update((arr) => [...arr, a]);
                }

                this.maxId = result.maxId;
                if (!this.maxId) {
                    this.maxReached = true;
                }
            })
            .catch((err: HttpErrorResponse) => {
                this.scrolledErrorOccured = true;
                setTimeout(() => {
                    this.scrolledErrorOccured = false;
                }, 5000);

                this.notificationService.notifyHttpError(err, currentAccount);
            })
            .then(() => {
                this.isLoading.set(false);
                this.isProcessingInfiniteScroll = false;
            });
    }

    refresh(): any {
        this.load(this._type, this._currentAccount);
    }

    goToTop(): any {
        const stream = this.accountslist().nativeElement as HTMLElement;
        setTimeout(() => {
            scrollToTopAnimated(stream);
        }, 0);
    }

    browseAccount(account: Account) {
        const acc = this.toolsService.getAccountFullHandle(account);
        this.browseAccountEvent.emit(acc);
    }

    onScroll() {
        const element = this.accountslist().nativeElement as HTMLElement;
        const atBottom = element.scrollHeight <= element.clientHeight + element.scrollTop + 1000;
        const atTop = element.scrollTop === 0;

        if (atBottom) {
            this.scrolledToBottom();
        }
    }

    private scrolledErrorOccured = false;
    private maxReached = false;
    private isProcessingInfiniteScroll = false;
}
