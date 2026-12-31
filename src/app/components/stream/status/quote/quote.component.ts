import { Component, OnInit, Input, ChangeDetectionStrategy, inject, input, output, signal } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCircle, faTimes } from '@fortawesome/free-solid-svg-icons';

import { Status, Account, Quote, ShallowQuote } from '../../../../services/models/mastodon.interfaces';
import { EmojiConverter, EmojiTypeEnum } from '../../../../tools/emoji.tools';
import { OpenThreadEvent, ToolsService } from '../../../../services/tools.service';
import { SettingsService } from '../../../../services/settings.service';
import { AccountInfo } from '../../../../states/accounts.state';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { StatusWrapper } from '../../../../models/common.model';
import { DatabindedTextComponent } from '../databinded-text/databinded-text.component';
import { PollComponent } from '../poll/poll.component';
import { AttachementsComponent } from '../attachements/attachements.component';
import { AccountEmojiPipe } from '../../../../pipes/account-emoji.pipe';
import { EnsureHttpsPipe } from '../../../../pipes/ensure-https.pipe';

@Component({
    selector: 'app-quote',
    templateUrl: './quote.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./quote.component.scss'],
    imports: [FaIconComponent, DatabindedTextComponent, PollComponent, AttachementsComponent, AccountEmojiPipe, EnsureHttpsPipe],
})
export class QuoteComponent implements OnInit {
    private readonly settingsService = inject(SettingsService);
    private readonly toolsService = inject(ToolsService);
    private readonly mastodonService = inject(MastodonWrapperService);

    private emojiConverter = new EmojiConverter();
    faCircle = faCircle;
    faTimes = faTimes;

    readonly displayStatus = signal<Status | undefined>(undefined);
    readonly displayStatusWrapper = signal<StatusWrapper | undefined>(undefined);
    readonly quoteState = signal<
        | 'pending'
        | 'accepted'
        | 'rejected'
        | 'revoked'
        | 'deleted'
        | 'unauthorized'
        | 'blocked_account'
        | 'blocked_domain'
        | 'muted_account'
        | undefined
    >(undefined);
    readonly error = signal<string | undefined>(undefined);

    quote: Quote;
    shallowQuote: ShallowQuote;

    readonly browseAccountEvent = output<string>();
    readonly browseHashtagEvent = output<string>();
    readonly browseThreadEvent = output<OpenThreadEvent>();
    readonly removed = output<void>();

    readonly accountInfo = input<AccountInfo>();
    readonly removable = input(false);

    @Input('quote')
    set setQuote(value: Quote | ShallowQuote) {
        this.quoteState.set(value.state);
        //this.quoteState = "revoked";

        const quoteValue = <Quote>value;

        if (quoteValue.quoted_status) {
            // Quote

            this.quote = quoteValue;
            this.displayStatus.set(quoteValue.quoted_status);

            if (!this.displayStatus()!.account.display_name) {
                this.displayStatus()!.account.display_name = this.displayStatus()!.account.username;
            }

            const statusContent = this.emojiConverter.applyEmojis(
                this.displayStatus()!.emojis,
                this.displayStatus()!.content,
                EmojiTypeEnum.medium,
            );
            this.statusContent.set(this.ensureMentionAreDisplayed(statusContent));
        } else {
            // ShallowQuote
            this.shallowQuote = <ShallowQuote>value;

            if (this.shallowQuote.quoted_status_id) {
                this.mastodonService
                    .getStatus(this.accountInfo(), this.shallowQuote.quoted_status_id)
                    .then((status) => {
                        this.displayStatus.set(status);
                        this.displayStatusWrapper.set(new StatusWrapper(status, this.accountInfo(), false, false));
                    })
                    .catch((err) => {
                        console.error(err);
                        this.error.set('Error retrieving status.');
                    });
            }
        }

        this.displayStatusWrapper.set(new StatusWrapper(this.displayStatus(), this.accountInfo(), false, false));
    }

    readonly statusContent = signal<string | undefined>(undefined);
    private freezeAvatarEnabled: boolean;

    constructor() {
        this.freezeAvatarEnabled = this.settingsService.getSettings().enableFreezeAvatar;
    }

    ngOnInit() {}

    // TODO: refactorise this
    private ensureMentionAreDisplayed(data: string): string {
        const mentions = this.displayStatus()!.mentions;
        if (!mentions || mentions.length === 0) {
            return data;
        }

        let textMentions = '';
        for (const m of mentions) {
            if (!data.includes(m.url)) {
                textMentions += `<span class="h-card"><a class="u-url mention" data-user="${m.id}" href="${m.url}" rel="ugc">@<span>${m.username}</span></a></span> `;
            }
        }
        if (textMentions !== '') {
            data = textMentions + data;
        }
        return data;
    }

    getReadableStatus(
        state:
            | 'pending'
            | 'accepted'
            | 'rejected'
            | 'revoked'
            | 'deleted'
            | 'unauthorized'
            | 'blocked_account'
            | 'blocked_domain'
            | 'muted_account',
    ): string {
        switch (state) {
            case 'pending':
                return 'Waiting for author authorization.';
            case 'rejected':
                return "Author rejected quote, can't be displayed.";
            case 'revoked':
                return "Author revoked quote, can't be displayed.";
            case 'deleted':
                return 'Post deleted.';
            case 'unauthorized':
                return 'Not authorized.';
            case 'blocked_account':
                return 'Blocked account.';
            case 'blocked_domain':
                return 'Blocked domain.';
            case 'muted_account':
                return 'Muted account.';
        }
        return '';
    }

    accountSelected(accountName: string): void {
        this.browseAccountEvent.emit(accountName);
    }

    hashtagSelected(hashtag: string): void {
        this.browseHashtagEvent.emit(hashtag);
    }

    textSelected(): boolean {
        let status = this.displayStatus()!;
        const accountInfo = this.accountInfo();

        if (status.reblog) {
            status = status.reblog;
        }

        const openThread = new OpenThreadEvent(status, accountInfo);
        this.browseThreadEvent.emit(openThread);
        return false;
    }

    quoteButtonSelected(): boolean {
        if (this.removable()) {
            this.removed.emit();
            return false;
        }

        return this.textSelected();
    }

    getAvatar(acc: Account): string {
        if (this.freezeAvatarEnabled) {
            return acc.avatar_static;
        } else {
            return acc.avatar;
        }
    }

    openAccount(account: Account): boolean {
        const accountName = this.toolsService.getAccountFullHandle(account);
        this.browseAccountEvent.emit(accountName);
        return false;
    }
}
