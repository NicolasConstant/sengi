import { Component, OnInit, Input, ChangeDetectionStrategy, inject, input, signal } from '@angular/core';
import { NgClass, AsyncPipe } from '@angular/common';
import { Store } from '@ngxs/store';
import { Observable, Subscription } from 'rxjs';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faLock } from '@fortawesome/free-solid-svg-icons';

import { Poll, PollOption, Status } from '../../../../services/models/mastodon.interfaces';
import { AccountInfo } from '../../../../states/accounts.state';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { NotificationService } from '../../../../services/notification.service';
import { ToolsService } from '../../../../services/tools.service';
import { StatusWrapper } from '../../../../models/common.model';
import { TimeLeftPipe } from '../../../../pipes/time-left.pipe';

@Component({
    selector: 'app-poll',
    templateUrl: './poll.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./poll.component.scss'],
    imports: [NgClass, FaIconComponent, AsyncPipe, TimeLeftPipe],
})
export class PollComponent implements OnInit {
    private readonly store = inject(Store);
    private notificationService = inject(NotificationService);
    private toolsService = inject(ToolsService);
    private mastodonService = inject(MastodonWrapperService);

    faLock = faLock;

    readonly pollName = signal<string | undefined>(undefined);
    readonly choiceType = signal<string | undefined>(undefined);
    readonly pollLocked = signal<boolean>(false);

    readonly errorOccuredWhenRetrievingPoll = signal<boolean>(false);

    private pollSelection: number[] = [];
    readonly options = signal<PollOptionWrapper[]>([]);

    private pollPerAccountId: { [id: string]: Promise<Poll> } = {};

    private readonly _poll = signal<Poll | undefined>(undefined);
    @Input()
    set poll(value: Poll) {
        if (!value) return;

        this._poll.set(value);

        this.pollName.set(this.poll.id);

        if (this.poll.multiple) {
            this.choiceType.set('checkbox');
        } else {
            this.choiceType.set('radio');
        }

        this.options.set([]);

        const maxVotes = Math.max(...this.poll.options.map((x) => x.votes_count));

        if (!this.poll.multiple) {
            //Fix for absurd values in pleroma
            this.poll.voters_count = this.poll.votes_count;
        } else if (this.poll.voters_count * this.poll.options.length < this.poll.votes_count) {
            this.poll.voters_count = this.poll.votes_count;
        }

        let i = 0;
        for (const opt of this.poll.options) {
            const optWrapper = new PollOptionWrapper(i, opt, this.poll.votes_count, this.poll.voters_count, opt.votes_count === maxVotes);
            this.options.update((arr) => [...arr, optWrapper]);
            i++;
        }
    }
    get poll(): Poll {
        return this._poll();
    }

    // @Input() provider: AccountInfo;
    readonly statusWrapper = input<StatusWrapper>();

    private accounts$: Observable<AccountInfo[]>;
    private accountSub: Subscription;

    private selectedAccount: AccountInfo;

    constructor() {
        this.accounts$ = this.store.select((state) => state.registeredaccounts.accounts);
    }

    ngOnInit() {
        this.pollPerAccountId[this.statusWrapper().provider.id] = Promise.resolve(this.poll);
        this.selectedAccount = this.statusWrapper().provider;

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            this.checkStatus(accounts);
        });
    }

    private checkStatus(accounts: AccountInfo[]): void {
        this.pollLocked.set(false);
        this.errorOccuredWhenRetrievingPoll.set(false);
        const newSelectedAccount = accounts.find((x) => x.isSelected);

        const accountChanged = this.selectedAccount.id !== newSelectedAccount.id;
        const statusWrapperValue = this.statusWrapper();
        if (
            accountChanged &&
            !this.pollPerAccountId[newSelectedAccount.id] &&
            (statusWrapperValue.status.visibility === 'public' || statusWrapperValue.status.visibility === 'unlisted')
        ) {
            this.setStatsAtZero();

            const statusWrapper = new StatusWrapper(
                statusWrapperValue.status,
                statusWrapperValue.provider,
                statusWrapperValue.applyCw,
                statusWrapperValue.hide,
            );
            this.pollPerAccountId[newSelectedAccount.id] = this.toolsService
                .getStatusUsableByAccount(newSelectedAccount, statusWrapper)
                .then((status: Status) => {
                    if (!status || !status.poll) return null;
                    return this.mastodonService.getPoll(newSelectedAccount, status.poll.id);
                })
                .then((poll: Poll) => {
                    this.poll = poll;
                    return poll;
                })
                .catch((err) => {
                    //this.notificationService.notifyHttpError(err, newSelectedAccount);
                    this.errorOccuredWhenRetrievingPoll.set(true);
                    this.pollPerAccountId[newSelectedAccount.id] = null;
                    return null;
                });
        } else if (
            statusWrapperValue.status.visibility !== 'public' &&
            statusWrapperValue.status.visibility !== 'unlisted' &&
            statusWrapperValue.provider.id !== newSelectedAccount.id
        ) {
            this.pollLocked.set(true);
        } else {
            this.pollPerAccountId[newSelectedAccount.id]
                .then((poll: Poll) => {
                    this.poll = poll;
                })
                .catch((err) => this.notificationService.notifyHttpError(err, newSelectedAccount));
        }
        this.selectedAccount = newSelectedAccount;
    }

    vote(): boolean {
        if (this.errorOccuredWhenRetrievingPoll()) return false;

        const selectedAccount = this.selectedAccount;
        const pollPromise = this.pollPerAccountId[selectedAccount.id];

        pollPromise
            .then((poll: Poll) => {
                return this.mastodonService.voteOnPoll(selectedAccount, poll.id, this.pollSelection);
            })
            .then((poll: Poll) => {
                this.poll = poll;
                this.pollPerAccountId[selectedAccount.id] = Promise.resolve(poll);
            })
            .catch((err) => this.notificationService.notifyHttpError(err, selectedAccount));
        return false;
    }

    private setStatsAtZero() {
        this.options.update((options) => options.map((p) => ({ ...p, votes_count: 0, percentage: '0' })));
    }

    refresh(): boolean {
        if (this.errorOccuredWhenRetrievingPoll()) return false;

        this.setStatsAtZero();

        const selectedAccount = this.selectedAccount;
        const pollPromise = this.pollPerAccountId[selectedAccount.id];

        pollPromise
            .then((poll: Poll) => {
                return this.mastodonService.getPoll(selectedAccount, poll.id);
            })
            .then((poll: Poll) => {
                this.poll = poll;
                this.pollPerAccountId[selectedAccount.id] = Promise.resolve(poll);
            })
            .catch((err) => this.notificationService.notifyHttpError(err, selectedAccount));

        return false;
    }

    onSelectionChange(entry: PollOptionWrapper) {
        const index = entry.id;
        if (this.poll.multiple) {
            if (this.pollSelection.includes(index)) {
                this.pollSelection = this.pollSelection.filter((x) => x !== index);
            } else {
                this.pollSelection.push(index);
            }
        } else {
            this.pollSelection.length = 0;
            this.pollSelection.push(index);
        }
    }
}

class PollOptionWrapper implements PollOption {
    constructor(index: number, option: PollOption, totalVotes: number, totalVoters: number, isMax: boolean) {
        let votesDivider = totalVotes;
        if (totalVoters && totalVoters > 0) {
            votesDivider = totalVoters;
        }

        this.id = index;
        this.title = option.title;
        this.votes_count = option.votes_count;
        if (totalVotes === 0) {
            this.percentage = '0';
        } else {
            this.percentage = ((this.votes_count / votesDivider) * 100).toFixed(0);
        }
        this.isMax = isMax;
    }

    id: number;
    title: string;
    votes_count: number;
    percentage: string;
    isMax: boolean;
}
