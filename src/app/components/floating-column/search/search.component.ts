import { Component, OnInit, Input, ElementRef, ChangeDetectionStrategy, inject, output, viewChild, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';

import { MastodonWrapperService } from '../../../services/mastodon-wrapper.service';
import { AccountInfo } from '../../../states/accounts.state';
import { Results, Account } from '../../../services/models/mastodon.interfaces';
import { ToolsService, OpenThreadEvent } from '../../../services/tools.service';
import { NotificationService } from '../../../services/notification.service';
import { StatusWrapper } from '../../../models/common.model';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';
import { AccountComponent } from '../../common/account/account.component';
import { StatusComponent } from '../../stream/status/status.component';

@Component({
    selector: 'app-search',
    templateUrl: './search.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./search.component.scss'],
    imports: [FormsModule, WaitingAnimationComponent, AccountComponent, StatusComponent],
})
export class SearchComponent implements OnInit {
    private readonly notificationService = inject(NotificationService);
    private readonly toolsService = inject(ToolsService);
    private readonly mastodonService = inject(MastodonWrapperService);

    @Input() searchHandle: string;

    readonly accounts = signal<Account[]>([]);
    readonly statuses = signal<StatusWrapper[]>([]);
    readonly hashtags = signal<string[]>([]);

    readonly isLoading = signal<boolean>(false);

    readonly browseAccountEvent = output<string>();
    readonly browseHashtagEvent = output<string>();
    readonly browseThreadEvent = output<OpenThreadEvent>();

    readonly searchElement = viewChild<ElementRef>('search');

    ngOnInit() {
        this.searchElement().nativeElement.focus();
    }

    onSubmit(): boolean {
        this.search(this.searchHandle);
        return false;
    }

    browseHashtag(hashtag: string): boolean {
        if (hashtag) {
            this.browseHashtagEvent.emit(hashtag);
        }
        return false;
    }

    browseThread(openThreadEvent: OpenThreadEvent): boolean {
        if (openThreadEvent) {
            this.browseThreadEvent.emit(openThreadEvent);
        }
        return false;
    }

    browseAccount(account: string): boolean {
        if (account) {
            this.browseAccountEvent.emit(account);
        }
        return false;
    }

    processAndBrowseAccount(account: Account): boolean {
        if (account) {
            const fullHandle = this.toolsService.getAccountFullHandle(account);
            this.browseAccountEvent.emit(fullHandle);
        }
        return false;
    }

    private lastAccountUsed: AccountInfo;
    private search(data: string) {
        if (!data) return;

        this.accounts.set([]);
        this.statuses.set([]);
        this.hashtags.set([]);
        this.isLoading.set(true);

        this.lastAccountUsed = this.toolsService.getSelectedAccounts()[0];

        this.toolsService
            .getInstanceInfo(this.lastAccountUsed)
            .then((instance) => {
                let version: 'v1' | 'v2' = 'v1';
                if (instance.major >= 3) version = 'v2';
                return this.mastodonService.search(this.lastAccountUsed, data, version, true);
            })
            .then((results: Results) => {
                if (results) {
                    this.accounts.set(results.accounts.slice(0, 7));
                    this.hashtags.set(results.hashtags);

                    if (
                        data &&
                        data[0] === '#' &&
                        !this.hashtags()
                            .map((x) => x.toLowerCase())
                            .includes(data.replace('#', '').toLowerCase())
                    ) {
                        this.hashtags.update((arr) => [data.replace('#', ''), ...arr]);
                    }

                    for (const status of results.statuses) {
                        const cwPolicy = this.toolsService.checkContentWarning(status);
                        const statusWrapper = new StatusWrapper(cwPolicy.status, this.lastAccountUsed, cwPolicy.applyCw, cwPolicy.hide);
                        this.statuses.update((arr) => [...arr, statusWrapper]);
                    }
                }
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, this.lastAccountUsed);
            })
            .then(() => {
                this.isLoading.set(false);
            });
    }
}
