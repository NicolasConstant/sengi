import {
    Component,
    OnInit,
    OnDestroy,
    Input,
    ElementRef,
    ComponentRef,
    ChangeDetectionStrategy,
    inject,
    signal,
    computed,
    output,
    viewChild,
    OutputRefSubscription,
    EventEmitter,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Overlay, OverlayConfig, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { Store } from '@ngxs/store';
import { Subscription, Observable } from 'rxjs';
import { UP_ARROW, DOWN_ARROW, ENTER, ESCAPE } from '@angular/cdk/keycodes';
import { faPaperclip, faGlobe, faGlobeAmericas, faLock, faLockOpen, faEnvelope, faPollH } from '@fortawesome/free-solid-svg-icons';
import { faClock, faWindowClose as faWindowCloseRegular } from '@fortawesome/free-regular-svg-icons';
import { ContextMenuService } from '../common/context-menu/context-menu.service';
import { ContextMenuComponent } from '../common/context-menu/context-menu.component';

import { VisibilityEnum, PollParameters, QuotePolicyEnum } from '../../services/mastodon.service';
import { MastodonWrapperService } from '../../services/mastodon-wrapper.service';
import { Status, Attachment, Poll, Quote, Preferences } from '../../services/models/mastodon.interfaces';
import { ToolsService, InstanceInfo, InstanceType } from '../../services/tools.service';
import { NotificationService } from '../../services/notification.service';
import { StatusWrapper } from '../../models/common.model';
import { AccountInfo, SelectAccount } from '../../states/accounts.state';
import { InstancesInfoService } from '../../services/instances-info.service';
import { MediaService } from '../../services/media.service';
import { AutosuggestSelection, AutosuggestUserActionEnum, AutosuggestComponent } from './autosuggest/autosuggest.component';
import { EmojiPickerComponent } from './emoji-picker/emoji-picker.component';
import { PollEditorComponent } from './poll-editor/poll-editor.component';
import { StatusSchedulerComponent } from './status-scheduler/status-scheduler.component';
import { ScheduledStatusService } from '../../services/scheduled-status.service';
import { StatusesStateService } from '../../services/statuses-state.service';
import { SettingsService } from '../../services/settings.service';
import { LanguageService } from '../../services/language.service';
import { ILanguage } from '../../states/settings.state';
import { LeftPanelType, NavigationService } from '../../services/navigation.service';
import { WaitingAnimationComponent } from '../waiting-animation/waiting-animation.component';
import { ContextMenuItemDirective } from '../common/context-menu/context-menu-item.directive';
import { MediaComponent } from './media/media.component';
import { QuoteComponent } from '../stream/status/quote/quote.component';
import { VisibilitySettingsComponent } from './visibility-settings/visibility-settings.component';

@Component({
    selector: 'app-create-status',
    templateUrl: './create-status.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./create-status.component.scss'],
    host: { '(window:resize)': 'onResize($event)' },
    imports: [
        FormsModule,
        AutosuggestComponent,
        PollEditorComponent,
        StatusSchedulerComponent,
        WaitingAnimationComponent,
        FaIconComponent,
        ContextMenuComponent,
        ContextMenuItemDirective,
        MediaComponent,
        QuoteComponent,
    ],
})
export class CreateStatusComponent implements OnInit, OnDestroy {
    private readonly navigationService = inject(NavigationService);
    private readonly languageService = inject(LanguageService);
    private readonly settingsService = inject(SettingsService);
    private readonly statusesStateService = inject(StatusesStateService);
    private readonly scheduledStatusService = inject(ScheduledStatusService);
    private readonly contextMenuService = inject(ContextMenuService);
    private readonly store = inject(Store);
    private readonly notificationService = inject(NotificationService);
    private readonly toolsService = inject(ToolsService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly instancesInfoService = inject(InstancesInfoService);
    private readonly mediaService = inject(MediaService);
    private readonly overlay = inject(Overlay);

    faPaperclip = faPaperclip;
    faGlobe = faGlobe;
    faGlobeAmericas = faGlobeAmericas;
    faLock = faLock;
    faLockOpen = faLockOpen;
    faEnvelope = faEnvelope;
    faPollH = faPollH;
    faClock = faClock;

    autoSuggestUserActionsStream = new EventEmitter<AutosuggestUserActionEnum>();
    private isRedrafting: boolean;

    private readonly _title = signal<string | undefined>(undefined);
    set title(value: string) {
        this._title.set(value);
        this.countStatusChar(this.status);
    }
    get title(): string {
        return this._title();
    }

    private readonly _status = signal('');
    @Input()
    set status(value: string) {
        if (this.isRedrafting) {
            this.statusesStateService.setStatusContent(value, null);
        } else {
            this.statusesStateService.setStatusContent(value, this.statusReplyingToWrapper);
        }
        this.countStatusChar(value);
        this.detectAutosuggestion(value);
        this._status.set(value);

        this.languageService.autoDetectLang(value);

        setTimeout(() => {
            this.autoGrow();
        }, 0);
    }
    get status(): string {
        return this._status();
    }

    private trim(s, mask) {
        while (~mask.indexOf(s[0])) {
            s = s.slice(1);
        }
        while (~mask.indexOf(s[s.length - 1])) {
            s = s.slice(0, -1);
        }
        return s;
    }

    @Input()
    set statusToEdit(value: StatusWrapper) {
        if (value) {
            this.removeQuotedStatus();
            this.isEditing.set(true);
            this.editingStatusId = value.status.id;
            this.redraftedStatus = value;
            this.mediaService.loadMedia(value.status.media_attachments);
        }
    }

    @Input()
    set statusToQuote(value: StatusWrapper) {
        if (value) {
            this.isEditing.set(false);
            this.editingStatusId = null;
            this.isRedrafting = false;

            this.quotedStatusWrapper = value;
            this.mediaService.clearMedia();
            const quotedStatus = value.status.reblog ?? value.status;
            this.quotedQuote.set({ state: 'accepted', quoted_status: quotedStatus });
            this.quotedStatusProvider.set(value.provider);
        }
    }

    removeQuotedStatus(): void {
        this.quotedStatusWrapper = null;
        this.quotedQuote.set(undefined);
        this.quotedStatusProvider.set(undefined);
    }

    @Input()
    set redraftedStatus(value: StatusWrapper) {
        if (value) {
            this.removeQuotedStatus();
            this.isRedrafting = true;
            this.statusLoaded = false;

            if (value.status && value.status.media_attachments) {
                this.mediaService.loadRedraftedMedia(value.status.media_attachments);
            }

            const newLine = String.fromCharCode(13, 10);
            let content = value.status.content;

            content = this.tranformHtmlRepliesToReplies(content);

            while (
                content.includes('<p>') ||
                content.includes('</p>') ||
                content.includes('<br>') ||
                content.includes('<br/>') ||
                content.includes('<br />')
            ) {
                content = content
                    .replace('<p>', '')
                    .replace('</p>', newLine + newLine)
                    .replace('<br />', newLine)
                    .replace('<br/>', newLine)
                    .replace('<br>', newLine);
            }

            content = this.trim(content, newLine);

            const parser = new DOMParser();
            const dom = parser.parseFromString(content, 'text/html');
            this.status = dom.body.textContent;

            // this.statusStateService.setStatusContent(this.status, this.statusReplyingToWrapper);

            // Retrieve mentions
            for (const mention of value.status.mentions) {
                if (this.status) {
                    this.status = this.status.replace(`@${mention.username}`, `@${mention.acct}`);
                }
            }

            this.setVisibilityFromStatus(value.status);
            this.setQuotePolicyFromStatus(value.status);
            this.title = value.status.spoiler_text;
            this.statusLoaded = true;

            if (value.status.in_reply_to_id) {
                this.isSending.set(true);
                this.mastodonService
                    .getStatus(value.provider, value.status.in_reply_to_id)
                    .then((status: Status) => {
                        const cwResult = this.toolsService.checkContentWarning(status);
                        this.statusReplyingToWrapper = new StatusWrapper(cwResult.status, value.provider, cwResult.applyCw, cwResult.hide);
                    })
                    .catch((err) => {
                        this.notificationService.notifyHttpError(err, value.provider);
                    })
                    .then(() => {
                        this.isSending.set(false);
                    });
            }

            if (value.status.poll) {
                this.pollIsActive.set(true);
                this.oldPoll.set(value.status.poll);
                // setTimeout(() => {
                //     if(this.pollEditor) this.pollEditor.loadPollParameters(value.status.poll);
                // }, 250);
            }
        }
    }

    readonly oldPoll = signal<Poll | undefined>(undefined);
    readonly quotedQuote = signal<Quote | undefined>(undefined);
    readonly quotedStatusProvider = signal<AccountInfo | undefined>(undefined);

    private maxCharLength: number;
    readonly charCountLeft = signal<number | undefined>(undefined);
    readonly charCountLeftDisplay = computed(() => {
        const count = this.charCountLeft();
        if (count === undefined) return undefined;
        if (Math.abs(count) <= 999) return count.toString();
        const compact = Number((count / 1000).toFixed(1));
        return `${compact}k`;
    });
    readonly postCounts = signal(1);
    readonly isSending = signal<boolean>(false);
    readonly mentionTooFarAwayError = signal<boolean>(false);
    readonly autosuggestData = signal<string | null>(null);
    readonly instanceSupportsPoll = signal(true);
    readonly instanceSupportsScheduling = signal(true);
    readonly instanceSupportsQuotes = signal(false);
    readonly isEditing = signal<boolean>(false);
    editingStatusId: string;
    readonly configuredLanguages = signal<ILanguage[]>([]);
    readonly selectedLanguage = signal<ILanguage | undefined>(undefined);
    readonly accounts = signal<AccountInfo[]>([]);
    readonly selectedAccountAvatar = signal<string>('');
    readonly accountAvatars = signal<{ [accountId: string]: string }>({});
    readonly postEditorAccountSelectorEnabled = signal<boolean>(false);
    private statusLoaded: boolean;
    private hasSuggestions: boolean;

    @Input() statusReplyingToWrapper: StatusWrapper;
    readonly onClose = output();
    readonly replyElement = viewChild<ElementRef>('reply');
    readonly fileInputElement = viewChild<ElementRef>('fileInput');
    readonly footerElement = viewChild<ElementRef>('footer');
    public readonly langContextMenu = viewChild<ContextMenuComponent>('langContextMenu');
    public readonly accountContextMenu = viewChild<ContextMenuComponent>('accountContextMenu');
    readonly pollEditor = viewChild(PollEditorComponent);
    readonly statusScheduler = viewChild(StatusSchedulerComponent);

    private _isDirectMention: boolean;
    @Input()
    set isDirectMention(value: boolean) {
        if (value) {
            this._isDirectMention = value;
            this.initMention();
        }
    }
    get isDirectMention(): boolean {
        return this._isDirectMention;
    }

    private _replyingUserHandle: string;
    @Input()
    set replyingUserHandle(value: string) {
        if (value) {
            this._replyingUserHandle = value;
            this.initMention();
        }
    }
    get replyingUserHandle(): string {
        return this._replyingUserHandle;
    }

    private statusReplyingTo: Status;
    private quotedStatusWrapper: StatusWrapper;

    readonly selectedPrivacy = signal<string>('Public');
    private selectedPrivacySetByRedraft = false;
    readonly selectedQuotePolicy = signal<QuotePolicyEnum>(QuotePolicyEnum.Public);
    private selectedQuotePolicySetByStatus = false;

    private accounts$: Observable<AccountInfo[]>;
    private accountSub: Subscription;
    private langSub: Subscription;
    private selectLangSub: Subscription;
    private selectedAccount: AccountInfo;

    constructor() {
        this.accounts$ = this.store.select((state) => state.registeredaccounts.accounts);
    }

    private initLanguages() {
        this.configuredLanguages.set(this.languageService.getConfiguredLanguages());
        this.selectedLanguage.set(this.languageService.getSelectedLanguage());
        this.langSub = this.languageService.configuredLanguagesChanged.subscribe((l) => {
            this.configuredLanguages.set(l);
            // if(this.configuredLanguages.length > 0
            //     && this.selectedLanguage
            //     && this.configuredLanguages.findIndex(x => x.iso639 === this.selectedLanguage.iso639)){
            //         this.languageService.setSelectedLanguage(this.configuredLanguages[0]);
            // }
        });
        this.selectLangSub = this.languageService.selectedLanguageChanged.subscribe((l) => {
            this.selectedLanguage.set(l);
        });
        if (!this.selectedLanguage() && this.configuredLanguages().length > 0) {
            this.languageService.setSelectedLanguage(this.configuredLanguages()[0]);
        }
    }

    setLanguage(lang: ILanguage): boolean {
        if (lang) {
            this.languageService.setSelectedLanguage(lang);
        }
        return false;
    }

    ngOnInit() {
        this.initLanguages();
        this.postEditorAccountSelectorEnabled.set(this.settingsService.getSettings().postEditorAccountSelectorEnabled);

        if (!this.isRedrafting) {
            this.status = this.statusesStateService.getStatusContent(this.statusReplyingToWrapper);
        }

        this.accountSub = this.accounts$.subscribe((accounts: AccountInfo[]) => {
            this.accountChanged(accounts);
        });
        this.selectedAccount = this.toolsService.getSelectedAccounts()[0];

        if (this.statusReplyingToWrapper) {
            if (this.statusReplyingToWrapper.status.reblog) {
                this.statusReplyingTo = this.statusReplyingToWrapper.status.reblog;
            } else {
                this.statusReplyingTo = this.statusReplyingToWrapper.status;
            }

            // let state = this.statusStateService.getStatusContent(this.statusReplyingToWrapper);
            // if (state && state !== '') {
            //     this.status = state;
            // } else {
            if (!this.status || this.status === '') {
                const uniqueMentions = this.getMentions(this.statusReplyingTo);
                for (const mention of uniqueMentions) {
                    this.status += `@${mention} `;
                }
            }

            this.setVisibilityFromStatus(this.statusReplyingTo);

            this.title = this.statusReplyingTo.spoiler_text;
        } else if (this.replyingUserHandle) {
            this.initMention();
        }

        this.statusLoaded = true;
        this.focus();

        this.innerHeight = window.innerHeight;
    }

    ngOnDestroy() {
        if (this.isRedrafting) {
            this.statusesStateService.resetStatusContent(null);
        }

        if (this.visibilitySettingsOverlayRef) {
            this.closeVisibilitySettings();
        }

        this.accountSub.unsubscribe();
        this.langSub.unsubscribe();
        this.selectLangSub.unsubscribe();
    }

    onNavigateToSettings(): boolean {
        this.navigationService.openPanel(LeftPanelType.Settings);
        return false;
    }

    onPaste(e: any) {
        if (this.quotedStatusWrapper) return;

        const items = (e.clipboardData || e.originalEvent.clipboardData).items;
        const blobs: File[] = [];
        for (const item of items) {
            if (item.type.indexOf('image') === 0) {
                const blob = item.getAsFile();
                blobs.push(blob);
            }
        }
        this.handleFileInput(blobs);
    }

    private visibilitySettingsOverlayRef: OverlayRef;
    private visibilitySettingsCloseSub: OutputRefSubscription;
    private visibilitySettingsPrivacySub: OutputRefSubscription;
    private visibilitySettingsQuotePolicySub: OutputRefSubscription;

    public openVisibilitySettings(e: MouseEvent): boolean {
        if (this.visibilitySettingsOverlayRef) return false;

        const anchorElement = new ElementRef({
            getBoundingClientRect: (): any => ({
                bottom: e.clientY,
                height: 0,
                left: e.clientX,
                right: e.clientX,
                top: e.clientY,
                width: 0,
            }),
        } as any);

        const positionStrategy = this.overlay
            .position()
            .flexibleConnectedTo(anchorElement)
            .withFlexibleDimensions(false)
            .withPush(true)
            .withViewportMargin(10)
            .withPositions([
                { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom' },
                { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top' },
                { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
                { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
                { originX: 'end', originY: 'center', overlayX: 'end', overlayY: 'center' },
                { originX: 'start', originY: 'center', overlayX: 'start', overlayY: 'center' },
            ]);

        const config = new OverlayConfig();
        config.positionStrategy = positionStrategy;
        config.scrollStrategy = this.overlay.scrollStrategies.reposition();

        this.visibilitySettingsOverlayRef = this.overlay.create(config);

        const comp = new ComponentPortal(VisibilitySettingsComponent);
        const compRef: ComponentRef<VisibilitySettingsComponent> = this.visibilitySettingsOverlayRef.attach(comp);
        compRef.setInput('initialPrivacy', this.selectedPrivacy());
        compRef.setInput('initialQuotePolicy', this.selectedQuotePolicy());
        compRef.setInput('quotePolicyAvailable', this.instanceSupportsQuotes());

        this.visibilitySettingsPrivacySub = compRef.instance.privacySelectedEvent.subscribe((privacy: string) => {
            this.selectedPrivacy.set(privacy);
        });
        this.visibilitySettingsQuotePolicySub = compRef.instance.quotePolicySelectedEvent.subscribe((policy: string) => {
            this.selectedQuotePolicy.set(this.toQuotePolicy(policy));
        });
        this.visibilitySettingsCloseSub = compRef.instance.closedEvent.subscribe(() => {
            this.closeVisibilitySettings();
        });

        return false;
    }

    private closeVisibilitySettings() {
        if (this.visibilitySettingsCloseSub) this.visibilitySettingsCloseSub.unsubscribe();
        if (this.visibilitySettingsPrivacySub) this.visibilitySettingsPrivacySub.unsubscribe();
        if (this.visibilitySettingsQuotePolicySub) this.visibilitySettingsQuotePolicySub.unsubscribe();
        if (this.visibilitySettingsOverlayRef) this.visibilitySettingsOverlayRef.dispose();
        this.visibilitySettingsOverlayRef = null;
        if (this.replyElement()) this.focus();
    }

    addMedia(): boolean {
        if (this.quotedStatusWrapper) return false;

        this.fileInputElement().nativeElement.click();
        return false;
    }

    handleFileInput(files: File[]): boolean {
        const acc = this.toolsService.getSelectedAccounts()[0];
        this.mediaService.uploadMedia(acc, files);
        return false;
    }

    private detectAutosuggestion(status: string) {
        if (!this.statusLoaded) return;

        if (!status.includes('@') && !status.includes('#')) {
            this.autosuggestData.set(null);
            this.hasSuggestions = false;
            return;
        }

        const caretPosition = this.replyElement().nativeElement.selectionStart;

        const lastChar = status.substr(caretPosition - 1, 1);
        const lastCharIsSpace = lastChar === ' ';

        const splitedStatus = status.split(/(\r\n|\n|\r)/);
        let offset = 0;
        let currentSection = '';
        for (const x of splitedStatus) {
            const sectionLength = x.length;
            if (offset + sectionLength >= caretPosition) {
                currentSection = x;
                break;
            } else {
                offset += sectionLength;
            }
        }

        const word = this.getWordByPos(currentSection, caretPosition - offset);
        if (!lastCharIsSpace && word && word.length > 1 && (word.startsWith('@') || word.startsWith('#'))) {
            this.autosuggestData.set(word);
            return;
        }

        this.autosuggestData.set(null);
        this.hasSuggestions = false;
    }

    private getWordByPos(str, pos) {
        const preText = str.substring(0, pos);
        if (preText.indexOf(' ') > 0) {
            const words = preText.split(' ');
            return words[words.length - 1]; //return last word
        } else {
            return preText;
        }

        // // str = str.replace(/(\r\n|\n|\r)/gm, "");
        // var left = str.substr(0, pos);
        // var right = str.substr(pos);

        // left = left.replace(/^.+ /g, "");
        // right = right.replace(/ .+$/g, "");

        // return left + right;
    }

    private focus(caretPos = null) {
        setTimeout(() => {
            this.replyElement().nativeElement.focus();

            if (caretPos) {
                this.replyElement().nativeElement.setSelectionRange(caretPos, caretPos);
            } else {
                this.replyElement().nativeElement.setSelectionRange(this.status.length, this.status.length);
            }
        }, 0);
    }

    private initMention() {
        this.statusLoaded = false;

        if (!this.selectedAccount) {
            this.selectedAccount = this.toolsService.getSelectedAccounts()[0];
        }

        if (this.isDirectMention) {
            this.setVisibility(VisibilityEnum.Direct);
        } else {
            this.getDefaultPrivacy();
        }
        this.status = `${this.replyingUserHandle} `;
        this.countStatusChar(this.status);

        this.statusLoaded = true;
        this.focus();
    }

    private accountChanged(accounts: AccountInfo[]): void {
        if (accounts && accounts.length > 0) {
            this.accounts.set(accounts);
            this.selectedAccount = accounts.filter((x) => x.isSelected)[0];
            this.loadSelectedAccountAvatar();
            this.loadAccountAvatars(accounts);

            const settings = this.settingsService.getAccountSettings(this.selectedAccount);
            if (settings.customStatusCharLengthEnabled) {
                this.maxCharLength = settings.customStatusCharLength;
                this.countStatusChar(this.status);
            } else {
                this.instancesInfoService
                    .getMaxStatusChars(this.selectedAccount.instance)
                    .then((maxChars: number) => {
                        this.maxCharLength = maxChars;
                        this.countStatusChar(this.status);
                    })
                    .catch((err: HttpErrorResponse) => {
                        this.notificationService.notifyHttpError(err, this.selectedAccount);
                    });
            }

            if (!this.statusReplyingToWrapper && !this.replyingUserHandle) {
                this.getDefaultPrivacy();
            }

            this.toolsService.getInstanceInfo(this.selectedAccount).then((instance: InstanceInfo) => {
                if (instance.type === InstanceType.Pixelfed) {
                    this.instanceSupportsPoll.set(false);
                    this.instanceSupportsScheduling.set(false);
                    this.pollIsActive.set(false);
                    this.scheduleIsActive.set(false);
                } else {
                    this.instanceSupportsPoll.set(true);
                    this.instanceSupportsScheduling.set(true);
                }

                this.instanceSupportsQuotes.set(this.instanceSupportsQuotesPolicy(instance));
                if (this.instanceSupportsQuotes()) {
                    this.getDefaultQuotePolicy();
                }
            });
        }
    }

    private loadSelectedAccountAvatar(): void {
        const account = this.selectedAccount;
        if (!account) return;

        this.toolsService.getAvatar(account).then((avatar) => {
            if (this.selectedAccount === account) {
                this.selectedAccountAvatar.set(avatar);
            }
        });
    }

    private loadAccountAvatars(accounts: AccountInfo[]): void {
        for (const account of accounts) {
            this.toolsService.getAvatar(account).then((avatar) => {
                this.accountAvatars.update((avatars) => {
                    if (avatars[account.id] === avatar) return avatars;
                    return { ...avatars, [account.id]: avatar };
                });
            });
        }
    }

    private getDefaultPrivacy() {
        this.instancesInfoService
            .getDefaultPrivacy(this.selectedAccount)
            .then((defaultPrivacy: VisibilityEnum) => {
                this.setVisibility(defaultPrivacy);
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, this.selectedAccount);
            });
    }

    private setVisibilityFromStatus(status: Status) {
        switch (status.visibility) {
            case 'unlisted':
                this.setVisibility(VisibilityEnum.Unlisted);
                break;
            case 'public':
                this.setVisibility(VisibilityEnum.Public);
                break;
            case 'private':
                this.setVisibility(VisibilityEnum.Private);
                break;
            case 'direct':
                this.setVisibility(VisibilityEnum.Direct);
                break;
        }

        this.selectedPrivacySetByRedraft = true;
    }

    private setVisibility(defaultPrivacy: VisibilityEnum) {
        if (this.selectedPrivacySetByRedraft) return;

        switch (defaultPrivacy) {
            case VisibilityEnum.Public:
                this.selectedPrivacy.set('Public');
                break;
            case VisibilityEnum.Unlisted:
                this.selectedPrivacy.set('Unlisted');
                break;
            case VisibilityEnum.Private:
                this.selectedPrivacy.set('Follows-only');
                break;
            case VisibilityEnum.Direct:
                this.selectedPrivacy.set('DM');
                break;
        }
    }

    private instanceSupportsQuotesPolicy(instance: InstanceInfo): boolean {
        const isMastodonBased =
            instance.type === InstanceType.Mastodon || instance.type === InstanceType.GlitchSoc || instance.type === InstanceType.Florence;
        return isMastodonBased && (instance.major > 4 || (instance.major === 4 && instance.minor >= 5));
    }

    private getDefaultQuotePolicy() {
        if (this.selectedQuotePolicySetByStatus) return;

        this.mastodonService
            .getPreferences(this.selectedAccount)
            .then((preferences: Preferences) => {
                const defaultQuotePolicy = preferences['posting:default:quote_policy'];
                if (typeof defaultQuotePolicy === 'string' && defaultQuotePolicy) {
                    this.selectedQuotePolicy.set(this.toQuotePolicy(defaultQuotePolicy));
                }
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, this.selectedAccount);
            });
    }

    private setQuotePolicyFromStatus(status: Status): void {
        this.selectedQuotePolicySetByStatus = true;

        const automatic = status.quote_approval?.automatic;
        if (automatic?.includes('public')) {
            this.selectedQuotePolicy.set(QuotePolicyEnum.Public);
        } else if (automatic?.includes('followers')) {
            this.selectedQuotePolicy.set(QuotePolicyEnum.Followers);
        } else {
            this.selectedQuotePolicy.set(QuotePolicyEnum.Nobody);
        }
    }

    private toQuotePolicy(value: string): QuotePolicyEnum {
        switch (value) {
            case QuotePolicyEnum.Followers:
                return QuotePolicyEnum.Followers;
            case QuotePolicyEnum.Nobody:
                return QuotePolicyEnum.Nobody;
            default:
                return QuotePolicyEnum.Public;
        }
    }

    private getQuoteApprovalPolicy(visibility: VisibilityEnum): QuotePolicyEnum {
        if (!this.instanceSupportsQuotes() || visibility === VisibilityEnum.Private || visibility === VisibilityEnum.Direct) {
            return null;
        }
        return this.selectedQuotePolicy();
    }

    private countStatusChar(status: string) {
        this.mentionTooFarAwayError.set(false);
        const parseStatus = this.parseStatus(status);

        const mentions = this.getMentionsFromStatus(status);
        if (mentions.length > 0) {
            let containAllMention = true;
            mentions.forEach((m) => {
                if (!parseStatus[0].includes(m)) {
                    containAllMention = false;
                }
            });

            if (!containAllMention) {
                this.mentionTooFarAwayError.set(true);
                this.charCountLeft.set(this.maxCharLength - status.length);
                this.postCounts.set(1);
                return;
            }
        }

        const currentStatus = parseStatus[parseStatus.length - 1];
        const statusExtraChars = this.getMentionExtraChars(currentStatus);
        const linksExtraChars = this.getLinksExtraChars(currentStatus);

        const statusLength = [...currentStatus].length - statusExtraChars - linksExtraChars;
        this.charCountLeft.set(this.maxCharLength - statusLength - this.getCwLength());
        this.postCounts.set(parseStatus.length);
    }

    private getCwLength(): number {
        let cwLength = 0;
        if (this.title) {
            cwLength = [...this.title].length;
        }
        return cwLength;
    }

    private getMentions(status: Status): string[] {
        let acct = status.account.acct;
        if (!acct.includes('@')) {
            acct += `@${status.account.url.replace('https://', '').split('/')[0]}`;
        }

        const mentions = [acct];
        status.mentions.forEach((m) => {
            let mentionAcct = m.acct;
            if (!mentionAcct.includes('@')) {
                mentionAcct += `@${m.url.replace('https://', '').split('/')[0]}`;
            }
            mentions.push(mentionAcct);
        });

        let uniqueMentions = [];
        for (const mention of mentions) {
            if (!uniqueMentions.includes(mention)) {
                uniqueMentions.push(mention);
            }
        }

        const selectedUser = this.toolsService.getSelectedAccounts()[0];
        uniqueMentions = uniqueMentions.filter(
            (x) => x.toLowerCase() !== `${selectedUser.username}@${selectedUser.instance}`.toLowerCase(),
        );

        return uniqueMentions;
    }

    onCtrlEnter(): boolean {
        this.onSubmit();
        return false;
    }

    async onSubmit(): Promise<boolean> {
        if (this.isSending() || this.mentionTooFarAwayError()) return false;

        this.isSending.set(true);

        let visibility: VisibilityEnum = VisibilityEnum.Unknown;
        switch (this.selectedPrivacy()) {
            case 'Public':
                visibility = VisibilityEnum.Public;
                break;
            case 'Unlisted':
                visibility = VisibilityEnum.Unlisted;
                break;
            case 'Follows-only':
                visibility = VisibilityEnum.Private;
                break;
            case 'DM':
                visibility = VisibilityEnum.Direct;
                break;
        }

        const acc = this.toolsService.getSelectedAccounts()[0];

        const mediaAttachments = (await this.mediaService.retrieveUpToDateMedia(acc)).map((x) => x.attachment);

        let usableStatus: Promise<Status>;
        if (this.statusReplyingToWrapper) {
            usableStatus = this.toolsService.getStatusUsableByAccount(acc, this.statusReplyingToWrapper);
        } else {
            usableStatus = Promise.resolve(null);
        }

        let usableQuotedStatus: Promise<Status>;
        if (this.quotedStatusWrapper) {
            usableQuotedStatus = this.toolsService.getStatusUsableByAccount(acc, this.quotedStatusWrapper);
        } else {
            usableQuotedStatus = Promise.resolve(null);
        }

        let poll: PollParameters = null;
        if (this.pollIsActive()) {
            poll = this.pollEditor().getPollParameters();
        }

        let scheduledTime = null;
        if (this.scheduleIsActive()) {
            scheduledTime = this.statusScheduler().getScheduledDate();
            if (!scheduledTime || scheduledTime === '') {
                this.isSending.set(false);
                return;
            }
        }

        Promise.all([usableStatus, usableQuotedStatus])
            .then(([status, quotedStatus]: [Status, Status]) => {
                if (this.quotedStatusWrapper && !quotedStatus) {
                    this.notificationService.notify(
                        null,
                        null,
                        'Quote failed: the quoted status cannot be resolved on your instance.',
                        true,
                    );
                    return null;
                }

                return this.sendStatus(
                    acc,
                    this.status,
                    visibility,
                    this.title,
                    status,
                    quotedStatus,
                    mediaAttachments,
                    poll,
                    scheduledTime,
                    this.editingStatusId,
                    this.getQuoteApprovalPolicy(visibility),
                );
            })
            .then((res: Status) => {
                if (!res) return;

                this.title = '';
                this.status = '';
                this.onClose.emit();

                if (this.scheduleIsActive()) {
                    this.scheduledStatusService.statusAdded(acc);
                }

                if (this.isRedrafting) {
                    this.statusesStateService.resetStatusContent(null);
                } else {
                    this.statusesStateService.resetStatusContent(this.statusReplyingToWrapper);
                }
            })
            .catch((err: HttpErrorResponse) => {
                this.notificationService.notifyHttpError(err, acc);
            })
            .then(() => {
                this.isSending.set(false);
            });

        return false;
    }

    private currentLang(): string {
        const lang = this.selectedLanguage();
        if (lang) {
            return lang.iso639;
        }
        return null;
    }

    private sendStatus(
        account: AccountInfo,
        status: string,
        visibility: VisibilityEnum,
        title: string,
        previousStatus: Status,
        quotedStatus: Status,
        attachments: Attachment[],
        poll: PollParameters,
        scheduledAt: string,
        editingStatusId: string,
        quoteApprovalPolicy: string = null,
    ): Promise<Status> {
        const parsedStatus = this.parseStatus(status);
        let resultPromise = Promise.resolve(previousStatus);

        for (let i = 0; i < parsedStatus.length; i++) {
            const s = parsedStatus[i];
            resultPromise = resultPromise
                .then((pStatus: Status) => {
                    let inReplyToId = null;
                    if (pStatus) {
                        inReplyToId = pStatus.id;
                    }

                    if (i === 0) {
                        let postPromise: Promise<Status>;

                        if (this.isEditing()) {
                            postPromise = this.mastodonService.editStatus(
                                account,
                                editingStatusId,
                                s,
                                visibility,
                                title,
                                inReplyToId,
                                attachments,
                                poll,
                                scheduledAt,
                                this.currentLang(),
                                quoteApprovalPolicy,
                            );
                        } else {
                            postPromise = this.mastodonService.postNewStatus(
                                account,
                                s,
                                visibility,
                                title,
                                inReplyToId,
                                attachments.map((x) => x.id),
                                poll,
                                scheduledAt,
                                this.currentLang(),
                                quotedStatus ? quotedStatus.id : null,
                                quoteApprovalPolicy,
                            );
                        }

                        return postPromise.then((status: Status) => {
                            this.mediaService.clearMedia();
                            return status;
                        });
                    } else {
                        if (this.isEditing()) {
                            return this.mastodonService.editStatus(
                                account,
                                editingStatusId,
                                s,
                                visibility,
                                title,
                                inReplyToId,
                                [],
                                null,
                                scheduledAt,
                                this.currentLang(),
                                quoteApprovalPolicy,
                            );
                        } else {
                            return this.mastodonService.postNewStatus(
                                account,
                                s,
                                visibility,
                                title,
                                inReplyToId,
                                [],
                                null,
                                scheduledAt,
                                this.currentLang(),
                                null,
                                quoteApprovalPolicy,
                            );
                        }
                    }
                })
                .then((status: Status) => {
                    if (this.statusReplyingToWrapper) {
                        const cwPolicy = this.toolsService.checkContentWarning(status);
                        this.notificationService.newStatusPosted(
                            this.statusReplyingToWrapper.status.id,
                            new StatusWrapper(cwPolicy.status, account, cwPolicy.applyCw, cwPolicy.hide),
                        );
                    }

                    return status;
                })
                .then((status: Status) => {
                    if (this.isEditing()) {
                        const cwPolicy = this.toolsService.checkContentWarning(status);
                        const statusWrapper = new StatusWrapper(status, account, cwPolicy.applyCw, cwPolicy.hide);

                        this.statusesStateService.statusEditedStatusChanged(status.url, account.id, statusWrapper);
                    }

                    return status;
                });
        }

        return resultPromise;
    }

    private parseStatus(status: string): string[] {
        const mentionExtraChars = this.getMentionExtraChars(status);
        const urlExtraChar = this.getLinksExtraChars(status);
        let trucatedStatus = `${status}`;
        const results = [];

        let aggregateMention = '';
        const mentions = this.getMentionsFromStatus(status);
        mentions.forEach((x) => {
            aggregateMention += `${x} `;
        });

        let currentMaxCharLength = this.maxCharLength + mentionExtraChars + urlExtraChar - this.getCwLength();
        let maxChars = currentMaxCharLength - 6;

        while (trucatedStatus.length > currentMaxCharLength) {
            const nextIndex = trucatedStatus.lastIndexOf(' ', maxChars);

            if (nextIndex === -1) {
                break;
            }

            results.push(trucatedStatus.substr(0, nextIndex) + ' (...)');
            trucatedStatus = aggregateMention + trucatedStatus.substr(nextIndex + 1);

            // Refresh max
            const mentionExtraChars = this.getMentionExtraChars(trucatedStatus);
            const urlExtraChar = this.getLinksExtraChars(trucatedStatus);
            currentMaxCharLength = this.maxCharLength + mentionExtraChars + urlExtraChar - this.getCwLength();
            maxChars = currentMaxCharLength - 6;
        }
        results.push(trucatedStatus);
        return results;
    }

    private getLinksExtraChars(status: string): number {
        let mentionExtraChars = 0;
        const links = status.split(/\s+/).filter((x) => x.startsWith('http://') || x.startsWith('https://'));
        for (const link of links) {
            if (link.length > 23) {
                mentionExtraChars += link.length - 23;
            }
        }

        return mentionExtraChars;
    }

    private getMentionExtraChars(status: string): number {
        let mentionExtraChars = 0;
        const mentions = this.getMentionsFromStatus(status);

        for (const mention of mentions) {
            if (mention.lastIndexOf('@') !== 0) {
                const domain = mention.split('@')[2];
                if (domain.length > 1) {
                    mentionExtraChars += domain.length + 1;
                }
            }
        }
        return mentionExtraChars;
    }

    private getMentionsFromStatus(status: string): string[] {
        return status.split(' ').filter((x) => x.indexOf('@') === 0 && x.length > 1);
    }

    suggestionSelected(selection: AutosuggestSelection) {
        if (this.status.includes(selection.pattern)) {
            this.status = this.replacePatternWithAutosuggest(this.status, selection.pattern, selection.autosuggest);

            const cleanStatus = this.status.replace(/\r?\n/g, ' ');
            let newCaretPosition = cleanStatus.indexOf(`${selection.autosuggest}`) + selection.autosuggest.length;
            if (newCaretPosition > cleanStatus.length) newCaretPosition = cleanStatus.length;

            this.autosuggestData.set(null);
            this.hasSuggestions = false;

            if (document.activeElement === this.replyElement().nativeElement) {
                setTimeout(() => {
                    this.replyElement().nativeElement.setSelectionRange(newCaretPosition, newCaretPosition);
                }, 0);
            } else {
                this.focus(newCaretPosition);
            }
        }
    }

    private replacePatternWithAutosuggest(status: string, pattern: string, autosuggest: string): string {
        status = status.replace(/ {2}/g, ' ');

        const newLine = String.fromCharCode(13, 10);
        // let statusPerLines = status.split(newLine);
        const statusPerLines = status.split(/\r?\n/);
        const statusPerLinesPerWords: string[][] = [];
        const regex = new RegExp(`^${pattern}$`, 'i');

        statusPerLines.forEach((line) => {
            let words = line.split(' ');

            words = words.map((word) => {
                return word.replace(regex, `${autosuggest}`);
            });

            statusPerLinesPerWords.push(words);
        });

        let result = '';
        const nberLines = statusPerLinesPerWords.length;
        let i = 0;

        statusPerLinesPerWords.forEach((line) => {
            i++;

            const wordCount = line.length;
            let w = 0;
            line.forEach((word) => {
                w++;
                result += `${word}`;

                if (w < wordCount || i === nberLines) {
                    result += ' ';
                }
            });
            if (i < nberLines) {
                result += newLine;
            }
        });

        result = result.replace('  ', ' ');

        const endRegex = new RegExp(`${autosuggest} $`, 'i');
        if (!result.match(endRegex)) {
            result = result.substring(0, result.length - 1);
        }

        return result;
    }

    suggestionsChanged(hasSuggestions: boolean) {
        this.hasSuggestions = hasSuggestions;
    }

    handleKeyDown(event: KeyboardEvent): boolean {
        if (this.hasSuggestions) {
            const keycode = event.keyCode;
            if (keycode === DOWN_ARROW || keycode === UP_ARROW || keycode === ENTER || keycode === ESCAPE) {
                event.stopImmediatePropagation();
                event.preventDefault();
                event.stopPropagation();

                switch (keycode) {
                    case DOWN_ARROW:
                        this.autoSuggestUserActionsStream.next(AutosuggestUserActionEnum.MoveDown);
                        break;
                    case UP_ARROW:
                        this.autoSuggestUserActionsStream.next(AutosuggestUserActionEnum.MoveUp);
                        break;
                    case ENTER:
                        this.autoSuggestUserActionsStream.next(AutosuggestUserActionEnum.Validate);
                        break;
                    case ESCAPE:
                        this.autosuggestData.set(null);
                        this.hasSuggestions = false;
                        break;
                }

                return false;
            }
        }
    }

    statusTextEditorLostFocus(): boolean {
        setTimeout(() => {
            this.autosuggestData.set(null);
            this.hasSuggestions = false;
        }, 250);
        return false;
    }

    private autoGrow() {
        const scrolling = this.replyElement().nativeElement.scrollHeight;

        if (scrolling > 110) {
            const isVisible = this.checkVisible(this.footerElement().nativeElement);
            //this.replyElement.nativeElement.style.height = `0px`;
            this.replyElement().nativeElement.style.height = `${this.replyElement().nativeElement.scrollHeight}px`;

            if (isVisible) {
                setTimeout(() => {
                    try {
                        this.footerElement().nativeElement.scrollIntoViewIfNeeded({ behavior: 'instant', block: 'end', inline: 'start' });
                    } catch (err) {
                        this.footerElement().nativeElement.scrollIntoView({ behavior: 'instant', block: 'end', inline: 'start' });
                    }
                }, 0);
            }
        }
    }

    private checkVisible(elm) {
        const rect = elm.getBoundingClientRect();
        const viewHeight = Math.max(document.documentElement.clientHeight, window.innerHeight);
        return !(rect.bottom < 0 || rect.top - viewHeight >= 0);
    }

    public onLangContextMenu($event: MouseEvent): void {
        this.contextMenuService.show.next({
            // Optional - if unspecified, all context menu components will open
            contextMenu: this.langContextMenu(),
            event: $event,
            item: null,
        });
        $event.preventDefault();
        $event.stopPropagation();
    }

    public onAccountContextMenu($event: MouseEvent): void {
        this.contextMenuService.show.next({
            contextMenu: this.accountContextMenu(),
            event: $event,
            item: null,
        });
        $event.preventDefault();
        $event.stopPropagation();
    }

    selectAccount(account: AccountInfo): boolean {
        if (account) {
            this.store.dispatch(new SelectAccount(account));
        }
        return false;
    }

    //https://stackblitz.com/edit/overlay-demo
    readonly emojiButtonElement = viewChild<ElementRef>('emojiButton');
    overlayRef: OverlayRef;

    public innerHeight: number;
    onResize(event) {
        this.innerHeight = window.innerHeight;
    }

    private emojiCloseSub: OutputRefSubscription;
    private emojiSelectedSub: OutputRefSubscription;
    private beforeEmojiCaretPosition: number;
    openEmojiPicker(e: MouseEvent): boolean {
        if (this.overlayRef) return false;

        this.beforeEmojiCaretPosition = this.replyElement().nativeElement.selectionStart;

        let topPosition = e.pageY;
        if (this.innerHeight - e.pageY < 360) {
            topPosition -= 360;
        }

        const config = new OverlayConfig();
        config.positionStrategy = this.overlay
            .position()
            .global()
            .left(`${e.pageX - 283}px`)
            .top(`${topPosition}px`);
        config.hasBackdrop = true;

        this.overlayRef = this.overlay.create(config);
        // this.overlayRef.backdropClick().subscribe(() => {
        //     this.overlayRef.dispose();
        // });

        const comp = new ComponentPortal(EmojiPickerComponent);
        const compRef: ComponentRef<EmojiPickerComponent> = this.overlayRef.attach(comp);
        this.emojiCloseSub = compRef.instance.closedEvent.subscribe(() => {
            this.closeEmojiPanel();
        });
        this.emojiSelectedSub = compRef.instance.emojiSelectedEvent.subscribe((emoji) => {
            if (emoji) {
                this.status = [
                    this.status.slice(0, this.beforeEmojiCaretPosition),
                    emoji,
                    ' ',
                    this.status.slice(this.beforeEmojiCaretPosition),
                ]
                    .join('')
                    .replace('  ', ' ');
                this.beforeEmojiCaretPosition += emoji.length + 1;

                this.closeEmojiPanel();
            }
        });

        return false;
    }

    private closeEmojiPanel() {
        if (this.emojiCloseSub) this.emojiCloseSub.unsubscribe();
        if (this.emojiSelectedSub) this.emojiSelectedSub.unsubscribe();
        if (this.overlayRef) this.overlayRef.dispose();
        this.overlayRef = null;
        this.focus(this.beforeEmojiCaretPosition);
    }

    closeEmoji(): boolean {
        this.overlayRef.dispose();
        return false;
    }

    readonly pollIsActive = signal<boolean>(false);
    addPoll(): boolean {
        if (this.quotedStatusWrapper) return false;

        this.pollIsActive.update((v) => !v);
        return false;
    }

    readonly scheduleIsActive = signal<boolean>(false);
    schedule(): boolean {
        this.scheduleIsActive.update((v) => !v);
        return false;
    }

    private tranformHtmlRepliesToReplies(data: string): string {
        const mastodonMentionRegex =
            /<span class="h-card"><a href="https:\/\/([a-zA-Z0-9.]{0,255})\/[a-zA-Z0-9_@/-]{0,255}" class="u-url mention">@<span>([a-zA-Z0-9_-]{0,255})<\/span><\/a><\/span>/gim;
        const pleromaMentionRegex =
            /<span class="h-card"><a data-user="[a-zA-Z0-9]{0,255}" class="u-url mention" href="https:\/\/([a-zA-Z0-9.]{0,255})\/[a-zA-Z0-9_@/-]{0,255}" rel="ugc">@<span>([a-zA-Z0-9_-]{0,255})<\/span><\/a><\/span>/gim;

        while (data.match(mastodonMentionRegex)) {
            data = data.replace(mastodonMentionRegex, '@$2@$1');
        }

        while (data.match(pleromaMentionRegex)) {
            data = data.replace(pleromaMentionRegex, '@$2@$1');
        }

        return data;
    }
}
