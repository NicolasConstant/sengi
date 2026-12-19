import { Component, OnInit, OnDestroy, Input, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription, lastValueFrom } from 'rxjs';
import { Store, Select } from '@ngxs/store';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheckSquare } from '@fortawesome/free-regular-svg-icons';
import { faPenAlt, faTrash, faPlus, faCheck, faTimes } from '@fortawesome/free-solid-svg-icons';

import { NotificationService } from '../../../../services/notification.service';
import { StreamElement, StreamTypeEnum, AddStream, RemoveAllStreams, RemoveStream } from '../../../../states/streams.state';
import { AccountWrapper } from '../../../../models/account.models';
import { RemoveAccount } from '../../../../states/accounts.state';
import { NavigationService } from '../../../../services/navigation.service';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { AccountSettings } from '../../../../states/settings.state';
import { SettingsService } from '../../../../services/settings.service';

import { ListEditorComponent } from './list-editor/list-editor.component';

@Component({
    selector: 'app-my-account',
    templateUrl: './my-account.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./my-account.component.scss'],
    imports: [FaIconComponent, ListEditorComponent, FormsModule],
})
export class MyAccountComponent implements OnInit, OnDestroy {
    private readonly settingsService = inject(SettingsService);
    private readonly store = inject(Store);
    private readonly navigationService = inject(NavigationService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly notificationService = inject(NotificationService);

    faPlus = faPlus;
    faTrash = faTrash;
    faPenAlt = faPenAlt;
    faCheckSquare = faCheckSquare;
    faCheck = faCheck;
    faTimes = faTimes;

    readonly avatarNotificationDisabled = signal<boolean>(false);
    readonly customStatusLengthEnabled = signal<boolean>(false);
    readonly customStatusLength = signal<number | undefined>(undefined);
    private accountSettings: AccountSettings;

    readonly availableStreams = signal<StreamWrapper[]>([]);
    readonly availableLists = signal<StreamWrapper[]>([]);

    private _account: AccountWrapper;
    @Input()
    set account(acc: AccountWrapper) {
        this._account = acc;
        this.loadStreams(acc);
        this.loadAccountSettings();
    }
    get account(): AccountWrapper {
        return this._account;
    }

    @Select((state) => state.streamsstatemodel.streams) streamElements$: Observable<StreamElement[]>;
    private streamChangedSub: Subscription;

    ngOnInit() {
        this.streamChangedSub = this.streamElements$.subscribe((streams: StreamElement[]) => {
            this.loadStreams(this.account);
        });
    }

    ngOnDestroy(): void {
        if (this.streamChangedSub) {
            this.streamChangedSub.unsubscribe();
        }
    }

    private loadAccountSettings() {
        this.accountSettings = this.settingsService.getAccountSettings(this.account.info);

        this.customStatusLengthEnabled.set(this.accountSettings.customStatusCharLengthEnabled);
        this.customStatusLength.set(this.accountSettings.customStatusCharLength);
        this.avatarNotificationDisabled.set(this.accountSettings.disableAvatarNotifications);
    }

    onCustomLengthEnabledChanged(): boolean {
        this.accountSettings.customStatusCharLengthEnabled = this.customStatusLengthEnabled();
        this.settingsService.saveAccountSettings(this.accountSettings);
        return false;
    }

    customStatusLengthChanged(event): boolean {
        this.accountSettings.customStatusCharLength = this.customStatusLength();
        this.settingsService.saveAccountSettings(this.accountSettings);
        return false;
    }

    private loadStreams(account: AccountWrapper) {
        const instance = account.info.instance;
        const loadedStreams = <StreamElement[]>this.store.snapshot().streamsstatemodel.streams;
        this.availableStreams.set(
            [
                new StreamWrapper(
                    new StreamElement(StreamTypeEnum.global, 'Federated Timeline', account.info.id, null, null, null, instance),
                ),
                new StreamWrapper(new StreamElement(StreamTypeEnum.local, 'Local Timeline', account.info.id, null, null, null, instance)),
                new StreamWrapper(new StreamElement(StreamTypeEnum.personnal, 'Home', account.info.id, null, null, null, instance)),
                new StreamWrapper(new StreamElement(StreamTypeEnum.activity, 'Notifications', account.info.id, null, null, null, instance)),
            ].map((s) => ({ ...s, isAdded: !!loadedStreams.find((x) => x.id === s.id) })),
        );

        // this.availableLists.length = 0;
        this.mastodonService
            .getLists(account.info)
            .then((streams: StreamElement[]) => {
                const wrappedLists: StreamWrapper[] = [];
                for (const stream of streams) {
                    const existingWrapper = this.availableLists().find((x) => x.id === stream.id);
                    if (existingWrapper) {
                        wrappedLists.push({ ...existingWrapper, isAdded: !!loadedStreams.find((x) => x.id == stream.id) });
                    } else {
                        const wrappedStream = new StreamWrapper(stream);
                        wrappedStream.isAdded = !!loadedStreams.find((x) => x.id == stream.id);
                        wrappedLists.push(wrappedStream);
                    }
                }
                this.availableLists.set(wrappedLists);
            })
            .then((_) => {
                this.availableLists.set(
                    [...this.availableLists()].sort((a, b) => {
                        if (a.name < b.name) {
                            return -1;
                        }
                        if (a.name > b.name) {
                            return 1;
                        }
                        return 0;
                    }),
                );
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, this.account.info);
            });
    }

    addStream(stream: StreamWrapper): boolean {
        if (stream && !stream.isAdded) {
            lastValueFrom(this.store.dispatch([new AddStream(stream)])).then(() => {
                stream.isAdded = true;
                this.availableStreams.update((arr) => arr.map((x) => (x.id === stream.id ? { ...x, isAdded: true } : x)));
                this.availableLists.update((arr) => arr.map((x) => (x.id === stream.id ? { ...x, isAdded: true } : x)));
            });
        }
        return false;
    }

    removeStream(stream: StreamWrapper): boolean {
        if (stream && stream.isAdded) {
            lastValueFrom(this.store.dispatch([new RemoveStream(stream.id)])).then(() => {
                stream.isAdded = false;
                this.availableStreams.update((arr) => arr.map((x) => (x.id === stream.id ? { ...x, isAdded: false } : x)));
                this.availableLists.update((arr) => arr.map((x) => (x.id === stream.id ? { ...x, isAdded: false } : x)));
            });
        }
        return false;
    }

    removeAccount(): boolean {
        const accountId = this.account.info.id;
        this.store.dispatch([new RemoveAllStreams(accountId), new RemoveAccount(accountId)]);
        this.navigationService.closePanel();
        return false;
    }

    readonly listTitle = signal<string | undefined>(undefined);
    readonly creationLoading = signal<boolean>(false);
    createList(): boolean {
        if (this.creationLoading() || !this.listTitle() || this.listTitle() == '') return false;

        this.creationLoading.set(true);
        this.mastodonService
            .createList(this.account.info, this.listTitle()!)
            .then((stream: StreamElement) => {
                this.listTitle.set(null);
                const wrappedStream = new StreamWrapper(stream);
                this.availableLists.update((arr) => [...arr, wrappedStream]);
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, this.account.info);
            })
            .then(() => {
                this.creationLoading.set(false);
            });

        return false;
    }

    editList(list: StreamWrapper): boolean {
        this.availableLists.update((arr) => arr.map((x) => (x.id === list.id ? { ...x, editList: !x.editList } : x)));
        return false;
    }

    openCloseDeleteConfirmation(list: StreamWrapper, state: boolean): boolean {
        this.availableLists.update((arr) => arr.map((x) => (x.id === list.id ? { ...x, confirmDeletion: state } : x)));
        return false;
    }

    deleteList(list: StreamWrapper): boolean {
        this.mastodonService
            .deleteList(this.account.info, list.listId)
            .then(() => {
                const isAdded = this.availableLists().find((x) => x.id === list.id)!.isAdded;
                if (isAdded) {
                    this.store.dispatch([new RemoveStream(list.id)]);
                }
                this.availableLists.set(this.availableLists().filter((x) => x.id !== list.id));
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, this.account.info);
            });

        return false;
    }

    onDisableAvatarNotificationChanged() {
        const settings = this.settingsService.getAccountSettings(this.account.info);
        settings.disableAvatarNotifications = this.avatarNotificationDisabled();
        this.settingsService.saveAccountSettings(settings);
    }
}

export class StreamWrapper extends StreamElement {
    constructor(stream: StreamElement) {
        super(stream.type, stream.name, stream.accountId, stream.tag, stream.list, stream.listId, stream.instance);
    }

    isAdded: boolean;
    confirmDeletion: boolean;
    editList: boolean;
}
