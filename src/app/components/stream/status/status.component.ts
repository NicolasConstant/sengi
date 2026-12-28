import {
    Component,
    OnInit,
    Input,
    ElementRef,
    ChangeDetectionStrategy,
    inject,
    input,
    output,
    viewChild,
    signal,
    OnDestroy,
} from '@angular/core';
import { NgClass, AsyncPipe, DatePipe } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faStar, faRetweet, faList, faThumbtack, faEdit, faQuoteRight, faQuoteLeft } from '@fortawesome/free-solid-svg-icons';
import { Subscription } from 'rxjs';

import { Status, Account, Translation } from '../../../services/models/mastodon.interfaces';
import { OpenThreadEvent, ToolsService } from '../../../services/tools.service';
import { ActionBarComponent } from './action-bar/action-bar.component';
import { StatusWrapper } from '../../../models/common.model';
import { EmojiConverter, EmojiTypeEnum } from '../../../tools/emoji.tools';
import { ContentWarningPolicyEnum } from '../../../states/settings.state';
import { StatusesStateService, StatusState } from '../../../services/statuses-state.service';
import { DatabindedTextComponent } from './databinded-text/databinded-text.component';
import { SettingsService } from '../../../services/settings.service';
import { StatusTranslateComponent } from './status-translate/status-translate.component';
import { PollComponent } from './poll/poll.component';
import { CardComponent } from './card/card.component';
import { AttachementsComponent } from './attachements/attachements.component';
import { QuoteComponent } from './quote/quote.component';
import { CreateStatusComponent } from '../../create-status/create-status.component';
import { TimeAgoPipe } from '../../../pipes/time-ago.pipe';
import { AccountEmojiPipe } from '../../../pipes/account-emoji.pipe';
import { EnsureHttpsPipe } from '../../../pipes/ensure-https.pipe';

@Component({
    selector: 'app-status',
    templateUrl: './status.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./status.component.scss'],
    imports: [
        FaIconComponent,
        NgClass,
        DatabindedTextComponent,
        StatusTranslateComponent,
        PollComponent,
        CardComponent,
        AttachementsComponent,
        QuoteComponent,
        ActionBarComponent,
        CreateStatusComponent,
        AsyncPipe,
        DatePipe,
        TimeAgoPipe,
        AccountEmojiPipe,
        EnsureHttpsPipe,
    ],
})
export class StatusComponent implements OnInit, OnDestroy {
    elem = inject(ElementRef);
    private readonly toolsService = inject(ToolsService);
    private readonly settingsService = inject(SettingsService);
    private readonly statusesStateService = inject(StatusesStateService);

    private emojiConverter = new EmojiConverter();

    faStar = faStar;
    faRetweet = faRetweet;
    faList = faList;
    faThumbtack = faThumbtack;
    faEdit = faEdit;
    faQuoteRight = faQuoteRight;
    faQuoteLeft = faQuoteLeft;

    readonly displayedStatus = signal<Status | undefined>(undefined);
    readonly displayedStatusWrapper = signal<StatusWrapper | undefined>(undefined);

    // statusAccountName: string;
    readonly statusContent = signal<string | undefined>(undefined);

    readonly reblog = signal<boolean>(false);
    readonly hasAttachments = signal<boolean>(false);
    replyingToStatus: boolean;
    readonly isCrossPoster = signal<boolean>(false);
    readonly isThread = signal<boolean>(false);
    readonly isOld = signal<boolean>(false);
    readonly isContentWarned = signal<boolean>(false);
    readonly hasReply = signal<boolean>(false);
    readonly contentWarningText = signal<string | undefined>(undefined);
    readonly isDirectMessage = signal<boolean>(false);
    readonly isSelected = signal<boolean>(false);
    readonly isRemote = signal<boolean>(false);

    private freezeAvatarEnabled: boolean;

    readonly hideStatus = signal<boolean>(false);

    readonly browseAccountEvent = output<string>();
    readonly browseHashtagEvent = output<string>();
    readonly browseThreadEvent = output<OpenThreadEvent>();
    readonly appActionBar = viewChild<ActionBarComponent>('appActionBar');

    readonly isThreadDisplay = input<boolean>();

    readonly notificationType = input<'mention' | 'reblog' | 'favourite' | 'poll' | 'update' | 'quote' | 'quoted_update'>();
    @Input() notificationAccount: Account;

    readonly context = input<'home' | 'notifications' | 'public' | 'thread' | 'account'>();

    private readonly _statusWrapper = signal<StatusWrapper | undefined>(undefined);
    readonly status = signal<Status | undefined>(undefined);

    private statusesStateServiceSub: Subscription;

    @Input()
    set statusWrapper(value: StatusWrapper) {
        if (!value || !value.status) {
            console.error('null status provided');
            this.hideStatus.set(true);
            return;
        }

        this._statusWrapper.set(value);
        this.status.set(value.status);
        this.isSelected.set(value.isSelected);
        this.isRemote.set(value.isRemote);

        if (this.status()!.reblog) {
            this.reblog.set(true);
            this.displayedStatus.set(this.status()!.reblog);
        } else {
            this.displayedStatus.set(this.status()!);
        }

        this.isDirectMessage.set(this.displayedStatus()!.visibility === 'direct');
        const cwPolicy = this.toolsService.checkContentWarning(this.displayedStatus()!);
        this.displayedStatusWrapper.set(new StatusWrapper(cwPolicy.status, value.provider, cwPolicy.applyCw, cwPolicy.hide));
        this.displayedStatusWrapper()!.isRemote = value.isRemote;

        this.checkLabels(this.displayedStatus()!);
        this.setContentWarning(this.displayedStatusWrapper()!);

        if (!this.displayedStatus()!.account.display_name) {
            this.displayedStatus()!.account.display_name = this.displayedStatus()!.account.username;
        }

        if (this.displayedStatus()!.media_attachments && this.displayedStatus()!.media_attachments.length > 0) {
            this.hasAttachments.set(true);
        }

        // const instanceUrl = 'https://' + this.status.uri.split('https://')[1].split('/')[0];
        // this.statusAccountName = this.emojiConverter.applyEmojis(this.displayedStatus.account.emojis, this.displayedStatus.account.display_name, EmojiTypeEnum.small);
        const statusContent = this.emojiConverter.applyEmojis(
            this.displayedStatus()!.emojis,
            this.displayedStatus()!.content,
            EmojiTypeEnum.medium,
        );
        this.statusContent.set(this.ensureMentionAreDisplayed(statusContent));

        this.validateFilteringStatus();
    }
    get statusWrapper(): StatusWrapper {
        return this._statusWrapper();
    }

    ngOnInit() {
        this.statusesStateServiceSub = this.statusesStateService.stateNotification.subscribe((notification) => {
            if (this._statusWrapper()!.status.url === notification.statusId && notification.isEdited) {
                this.statusWrapper = notification.editedStatus;
            }
        });

        this.freezeAvatarEnabled = this.settingsService.getSettings().enableFreezeAvatar;
    }

    ngOnDestroy() {
        if (this.statusesStateServiceSub) this.statusesStateServiceSub.unsubscribe();
    }

    private validateFilteringStatus() {
        const filterStatus = this.displayedStatus()!.filtered;

        if (!filterStatus || filterStatus.length === 0) return;

        // if(!this.context){
        //     console.warn('this.context not found');
        //     console.warn(this.context);
        // }

        for (const filter of filterStatus) {
            const context = this.context();
            if (context && filter.filter.context && filter.filter.context.length > 0) {
                if (!filter.filter.context.includes(context)) continue;
            }

            if (filter.filter.filter_action === 'warn') {
                this.isContentWarned.set(true);

                let filterTxt = `FILTERED:`;
                for (const w of filter.keyword_matches) {
                    filterTxt += ` ${w}`;
                }

                this.contentWarningText.set(filterTxt);
            } else if (filter.filter.filter_action === 'hide') {
                this.hideStatus.set(true);
            }
        }
    }

    getAvatar(acc: Account): string {
        if (this.freezeAvatarEnabled) {
            return acc.avatar_static;
        } else {
            return acc.avatar;
        }
    }

    private ensureMentionAreDisplayed(data: string): string {
        const mentions = this.displayedStatus()!.mentions;
        if (!mentions || mentions.length === 0) return data;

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

    private setContentWarning(status: StatusWrapper) {
        this.hideStatus.set(status.hide);
        this.isContentWarned.set(status.applyCw);

        const spoiler = this.htmlEncode(status.status.spoiler_text);
        this.contentWarningText.set(this.emojiConverter.applyEmojis(this.displayedStatus()!.emojis, spoiler, EmojiTypeEnum.medium));
    }

    private htmlEncode(str: string): string {
        const encodedStr = str.replace(/[\u00A0-\u9999<>\&]/gim, function (i) {
            return '&#' + i.charCodeAt(0) + ';';
        });
        return encodedStr;
    }

    removeContentWarning(): boolean {
        this.isContentWarned.set(false);
        this.appActionBar().showContent();
        return false;
    }

    changeCw(cwIsActive: boolean) {
        this.isContentWarned.set(cwIsActive);
    }

    public readonly databindedText = viewChild<DatabindedTextComponent>('databindedtext');

    onTranslation(translation: Translation) {
        let statusContent = translation.content;

        // clean up a bit some issues (not reliable)
        while (statusContent.includes('<span>@')) {
            statusContent = statusContent.replace('<span>@', '@<span>');
        }
        while (statusContent.includes('h<span class="invisible">')) {
            statusContent = statusContent.replace('h<span class="invisible">', '<span class="invisible">h');
        }
        while (statusContent.includes('<span>#')) {
            statusContent = statusContent.replace('<span>#', '#<span>');
        }

        statusContent = this.emojiConverter.applyEmojis(this.displayedStatus()!.emojis, statusContent, EmojiTypeEnum.medium);
        this.statusContent.set(this.ensureMentionAreDisplayed(statusContent));

        setTimeout((x) => {
            this.databindedText().processEventBindings();
        }, 500);
    }

    private checkLabels(status: Status) {
        //since API is limited with federated status...
        if (!status.account.bot) {
            if (status.uri.includes('birdsite.link')) {
                this.isCrossPoster.set(true);
            } else if (status.application) {
                const usedApp = status.application.name.toLowerCase();
                if (usedApp && (usedApp.includes('moa') || usedApp.includes('birdsite') || usedApp.includes('twitter'))) {
                    this.isCrossPoster.set(true);
                }
            }
        }

        if (this.isThreadDisplay()) return;

        if (status.in_reply_to_account_id && status.in_reply_to_account_id === status.account.id) {
            this.isThread.set(true);
        }

        this.hasReply.set(status.replies_count > 0);

        const createdAt = new Date(status.created_at);
        const now = new Date();
        now.setMonth(now.getMonth() - 3);
        if (now > createdAt) {
            this.isOld.set(true);
        }
    }

    openAccount(account: Account): boolean {
        const accountName = this.toolsService.getAccountFullHandle(account);
        this.browseAccountEvent.emit(accountName);
        return false;
    }

    openReply(): boolean {
        this.replyingToStatus = !this.replyingToStatus;

        return false;
    }

    closeReply(): boolean {
        this.replyingToStatus = false;
        return false;
    }

    accountSelected(accountName: string): void {
        this.browseAccountEvent.emit(accountName);
    }

    hashtagSelected(hashtag: string): void {
        this.browseHashtagEvent.emit(hashtag);
    }

    textSelected(): boolean {
        if (this.isSelected()) return false;

        const wrapper = this._statusWrapper()!;
        const status = wrapper.status;
        const accountInfo = wrapper.provider;

        let openThread: OpenThreadEvent;
        if (status.reblog) {
            openThread = new OpenThreadEvent(status.reblog, accountInfo);
        } else {
            openThread = new OpenThreadEvent(status, accountInfo);
        }

        this.browseThreadEvent.emit(openThread);
        return false;
    }

    browseThread(event: OpenThreadEvent): void {
        this.browseThreadEvent.emit(event);
    }

    openUrl(url: string): boolean {
        event.preventDefault();
        window.open(url, '_blank');
        return false;
    }
}
