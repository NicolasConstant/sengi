import {
    Component,
    OnInit,
    Input,
    OnDestroy,
    ChangeDetectionStrategy,
    inject,
    input,
    output,
    viewChild,
    EventEmitter,
    signal,
} from '@angular/core';
import { Subject, Subscription, Observable } from 'rxjs';
import { Store } from '@ngxs/store';

import { StreamElement, StreamTypeEnum, AddStream } from '../../../states/streams.state';
import { OpenThreadEvent, ToolsService } from '../../../services/tools.service';
import { StreamStatusesComponent } from '../stream-statuses/stream-statuses.component';
import { AccountInfo } from '../../../states/accounts.state';
import { MastodonWrapperService } from '../../../services/mastodon-wrapper.service';

@Component({
    selector: 'app-hashtag',
    templateUrl: './hashtag.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./hashtag.component.scss'],
    imports: [StreamStatusesComponent],
})
export class HashtagComponent implements OnInit, OnDestroy {
    private readonly store = inject(Store);
    private readonly toolsService = inject(ToolsService);
    private readonly mastodonService = inject(MastodonWrapperService);

    readonly refreshEventEmitter = input<EventEmitter<any>>(undefined);
    readonly goToTopEventEmitter = input<EventEmitter<any>>(undefined);

    readonly browseAccountEvent = output<string>();
    readonly browseHashtagEvent = output<string>();
    readonly browseThreadEvent = output<OpenThreadEvent>();

    private readonly _hashtagElement = signal<StreamElement | undefined>(undefined);
    @Input()
    set hashtagElement(hashtagElement: StreamElement) {
        this._hashtagElement.set(hashtagElement);
        this.lastUsedAccount = this.toolsService.getSelectedAccounts()[0];
    }
    get hashtagElement(): StreamElement {
        return this._hashtagElement()!;
    }

    readonly appStreamStatuses = viewChild<StreamStatusesComponent>('appStreamStatuses');

    goToTopSubject: Subject<void> = new Subject<void>();

    private lastUsedAccount: AccountInfo;
    private refreshSubscription: Subscription;
    private goToTopSubscription: Subscription;
    readonly isHashtagFollowingAvailable = signal<boolean>(false);
    readonly isFollowingHashtag = signal<boolean>(false);

    private accounts$: Observable<AccountInfo[]>;

    private accountSub: Subscription;

    readonly followingLoading = signal<boolean>(false);
    readonly unfollowingLoading = signal<boolean>(false);

    readonly columnAdded = signal<boolean>(false);

    constructor() {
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
        this.lastUsedAccount = this.toolsService.getSelectedAccounts()[0];
        this.updateHashtagFollowStatus(this.lastUsedAccount);

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            const selectedAccounts = accounts.filter((x) => x.isSelected);
            if (selectedAccounts.length > 0) {
                this.lastUsedAccount = selectedAccounts[0];
                this.updateHashtagFollowStatus(this.lastUsedAccount);
            }
        });
    }

    ngOnDestroy(): void {
        if (this.refreshSubscription) this.refreshSubscription.unsubscribe();
        if (this.goToTopSubscription) this.goToTopSubscription.unsubscribe();
        if (this.accountSub) this.accountSub.unsubscribe();
    }

    goToTop(): boolean {
        this.goToTopSubject.next();
        return false;
    }

    addColumn(event): boolean {
        event.stopPropagation();

        const hashtag = this.hashtagElement.tag;
        const newStream = new StreamElement(
            StreamTypeEnum.tag,
            `${hashtag}`,
            this.lastUsedAccount.id,
            hashtag,
            null,
            null,
            this.lastUsedAccount.instance,
        );
        this.store.dispatch([new AddStream(newStream)]);

        this.columnAdded.set(true);

        return false;
    }

    refresh(): any {
        this.lastUsedAccount = this.toolsService.getSelectedAccounts()[0];
        this.updateHashtagFollowStatus(this.lastUsedAccount);
        if (this.isHashtagFollowingAvailable()) {
            this.checkIfFollowingHashtag(this.lastUsedAccount);
        }
        this.appStreamStatuses().refresh();
    }

    browseAccount(account: string) {
        this.browseAccountEvent.emit(account);
    }

    browseHashtag(hashtag: string) {
        if (this.hashtagElement.tag === hashtag) return false;

        this.browseHashtagEvent.emit(hashtag);
    }

    browseThread(openThreadEvent: OpenThreadEvent): void {
        this.browseThreadEvent.emit(openThreadEvent);
    }

    private updateHashtagFollowStatus(account: AccountInfo): void {
        this.toolsService.getInstanceInfo(account).then((instanceInfo) => {
            if (instanceInfo.major >= 4) {
                this.isHashtagFollowingAvailable.set(true);
                this.checkIfFollowingHashtag(account);
            } else {
                this.isHashtagFollowingAvailable.set(false);
            }
        });
    }

    private checkIfFollowingHashtag(account: AccountInfo): void {
        this.mastodonService.getHashtag(account, this.hashtagElement.tag).then((tag) => {
            this.isFollowingHashtag.set(tag.following);
        });
    }

    followThisHashtag(event): boolean {
        this.followingLoading.set(true);
        event.stopPropagation();
        this.mastodonService.followHashtag(this.lastUsedAccount, this.hashtagElement.tag).then((tag) => {
            this.isFollowingHashtag.set(tag.following);
            this.followingLoading.set(false);
        });
        return false;
    }

    unfollowThisHashtag(event): boolean {
        this.unfollowingLoading.set(true);
        event.stopPropagation();
        this.mastodonService.unfollowHashtag(this.lastUsedAccount, this.hashtagElement.tag).then((tag) => {
            this.isFollowingHashtag.set(tag.following);
            this.unfollowingLoading.set(false);
        });
        return false;
    }
}
