import { Component, OnDestroy, OnInit, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Howl } from 'howler';
import { Subscription } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { ToolsService, InstanceType } from '../../../services/tools.service';
import { UserNotificationService, NotificationSoundDefinition } from '../../../services/user-notification.service';
import { ServiceWorkerService } from '../../../services/service-worker.service';
import {
    ContentWarningPolicy,
    ContentWarningPolicyEnum,
    TimeLineModeEnum,
    TimeLineHeaderEnum,
    ILanguage,
} from '../../../states/settings.state';
import { NotificationService } from '../../../services/notification.service';
import { NavigationService } from '../../../services/navigation.service';
import { SettingsService } from '../../../services/settings.service';
import { MyElectronService } from '../../../services/electron.service';
import { ElectronUpdateService } from '../../../services/electron-update.service';
import { LanguageService } from '../../../services/language.service';
import { ThemeService } from '../../../themes/theme.service';
import { Theme, ThemeTypeEnum } from '../../../themes/theme-common';
import { SettingsTransferMode } from '../../settings-transfer/settings-transfer-dialog.component';
import { WaitingAnimationComponent } from '../../waiting-animation/waiting-animation.component';

@Component({
    selector: 'app-settings',
    templateUrl: './settings.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./settings.component.scss'],
    imports: [FormsModule, ReactiveFormsModule, WaitingAnimationComponent],
})
export class SettingsComponent implements OnInit, OnDestroy {
    private readonly languageService = inject(LanguageService);
    private readonly settingsService = inject(SettingsService);
    private readonly electronService = inject(MyElectronService);
    private readonly electronUpdateService = inject(ElectronUpdateService);
    private readonly navigationService = inject(NavigationService);
    private formBuilder = inject(FormBuilder);
    private serviceWorkersService = inject(ServiceWorkerService);
    private readonly toolsService = inject(ToolsService);
    private readonly notificationService = inject(NotificationService);
    private readonly userNotificationsService = inject(UserNotificationService);
    private readonly themeService = inject(ThemeService);

    readonly notificationSounds = signal<NotificationSoundDefinition[]>([]);
    notificationSoundId: string;
    readonly notificationForm = signal<FormGroup | undefined>(undefined);

    readonly themeList = signal<Theme[]>([]);
    themeId: number;
    readonly themeForm = signal<FormGroup | undefined>(undefined);

    readonly disableAutofocusEnabled = signal<boolean>(false);
    readonly postEditorAccountSelectorEnabled = signal<boolean>(false);
    readonly disableRemoteStatusFetchingEnabled = signal<boolean>(false);
    readonly disableAvatarNotificationsEnabled = signal<boolean>(false);
    readonly disableSoundsEnabled = signal<boolean>(false);
    readonly disableLangAutodetectEnabled = signal<boolean>(false);
    readonly enableAltLabelEnabled = signal<boolean>(false);
    readonly enableFreezeAvatarEnabled = signal<boolean>(false);
    readonly disableGifsAutoplayEnabled = signal<boolean>(false);
    readonly version = signal<string | undefined>(undefined);
    readonly electronVersion = signal<string | undefined>(undefined);
    readonly isElectron = signal<boolean>(false);

    readonly disableElectronUpdatesNotificationEnabled = signal<boolean>(false);

    readonly hasPleromaAccount = signal<boolean>(false);
    readonly autoFollowOnListEnabled = signal<boolean>(false);

    readonly twitterBridgeEnabled = signal<boolean>(false);

    readonly columnShortcutEnabled = signal<ColumnShortcut>(ColumnShortcut.Ctrl);
    readonly timeLineHeader = signal<TimeLineHeaderEnum>(TimeLineHeaderEnum.Title_DomainName);
    readonly timeLineMode = signal<TimeLineModeEnum>(TimeLineModeEnum.OnTop);
    readonly contentWarningPolicy = signal<ContentWarningPolicyEnum>(ContentWarningPolicyEnum.None);

    readonly configuredLangs = signal<ILanguage[]>([]);
    searchedLangs: ILanguage[] = [];
    searchLang: string;

    private addCwOnContent: string;
    set setAddCwOnContent(value: string) {
        this.setCwPolicy(null, value, null, null);
        this.addCwOnContent = value.trim();
    }
    get setAddCwOnContent(): string {
        return this.addCwOnContent;
    }

    private removeCwOnContent: string;
    set setRemoveCwOnContent(value: string) {
        this.setCwPolicy(null, null, value, null);
        this.removeCwOnContent = value.trim();
    }
    get setRemoveCwOnContent(): string {
        return this.removeCwOnContent;
    }

    private contentHidedCompletely: string;
    set setContentHidedCompletely(value: string) {
        this.setCwPolicy(null, null, null, value);
        this.contentHidedCompletely = value.trim();
    }
    get setContentHidedCompletely(): string {
        return this.contentHidedCompletely;
    }

    private twitterBridgeInstance: string;
    set setTwitterBridgeInstance(value: string) {
        const instance = value.replace('https://', '').replace('http://', '').replace('/', '').trim();
        this.setBridgeInstance(instance);
        this.twitterBridgeInstance = instance;
    }
    get setTwitterBridgeInstance(): string {
        return this.twitterBridgeInstance;
    }

    private languageSub: Subscription;

    ngOnInit() {
        this.languageSub = this.languageService.configuredLanguagesChanged.subscribe((l) => {
            if (l) {
                this.configuredLangs.set(l);
            }
        });

        this.version.set(environment.VERSION);
        this.isElectron.set(this.electronService.isElectron());

        this.electronService
            .getVersion()
            .then((v) => {
                if (v) this.electronVersion.set(v);
            })
            .catch((err) => console.error(err));

        const settings = this.settingsService.getSettings();

        this.notificationSounds.set(this.userNotificationsService.getAllNotificationSounds());
        this.notificationSoundId = settings.notificationSoundFileId;
        this.notificationForm.set(
            this.formBuilder.group({
                countryControl: [this.notificationSounds()![this.notificationSoundId].id],
            }),
        );

        this.themeList.set(this.themeService.getAvailableThemes());
        this.themeId = this.themeService.getActiveTheme().theme_type;
        this.themeForm.set(
            this.formBuilder.group({
                themeControl: [this.themeList().find((x) => x.theme_type == this.themeId).theme_type],
            }),
        );

        this.disableAutofocusEnabled.set(settings.disableAutofocus);
        this.postEditorAccountSelectorEnabled.set(settings.postEditorAccountSelectorEnabled);
        this.disableAvatarNotificationsEnabled.set(settings.disableAvatarNotifications);
        this.disableSoundsEnabled.set(settings.disableSounds);
        this.disableRemoteStatusFetchingEnabled.set(settings.disableRemoteStatusFetching);

        if (!settings.columnSwitchingWinAlt) {
            this.columnShortcutEnabled.set(ColumnShortcut.Ctrl);
        } else {
            this.columnShortcutEnabled.set(ColumnShortcut.Win);
        }

        this.contentWarningPolicy.set(settings.contentWarningPolicy.policy);
        this.addCwOnContent = settings.contentWarningPolicy.addCwOnContent.join(';');
        this.removeCwOnContent = settings.contentWarningPolicy.removeCwOnContent.join(';');
        this.contentHidedCompletely = settings.contentWarningPolicy.hideCompletlyContent.join(';');

        this.timeLineHeader.set(settings.timelineHeader);
        this.timeLineMode.set(settings.timelineMode);

        this.autoFollowOnListEnabled.set(settings.autoFollowOnListEnabled);
        const accs = this.toolsService.getAllAccounts();
        accs.forEach((a) => {
            this.toolsService
                .getInstanceInfo(a)
                .then((ins) => {
                    if (ins.type === InstanceType.Pleroma) {
                        this.hasPleromaAccount.set(true);
                    }
                })
                .catch((err) => console.error(err));
        });

        this.twitterBridgeEnabled.set(settings.twitterBridgeEnabled);
        this.twitterBridgeInstance = settings.twitterBridgeInstance;

        this.configuredLangs.set(this.languageService.getConfiguredLanguages());
        this.disableLangAutodetectEnabled.set(settings.disableLangAutodetec);
        this.enableAltLabelEnabled.set(settings.enableAltLabel);
        this.enableFreezeAvatarEnabled.set(settings.enableFreezeAvatar);
        this.disableGifsAutoplayEnabled.set(settings.disableGifsAutoplay);
        this.disableElectronUpdatesNotificationEnabled.set(settings.disableElectronUpdatesNotification);
    }

    ngOnDestroy(): void {
        if (this.languageSub) this.languageSub.unsubscribe();
    }

    iconMenuLocked = true;
    toogleLockIconMenu(): boolean {
        this.navigationService.changeIconMenuState(this.iconMenuLocked);
        this.iconMenuLocked = !this.iconMenuLocked;
        return false;
    }

    onSearchLang(input: string) {
        this.searchedLangs = this.languageService.searchLanguage(input);
    }

    onAddLang(lang: ILanguage): boolean {
        if (this.configuredLangs().findIndex((x) => x.iso639 === lang.iso639) >= 0) return false;

        // this.configuredLangs.push(lang);
        this.languageService.addLanguage(lang);

        this.searchLang = '';
        this.searchedLangs.length = 0;

        return false;
    }

    onRemoveLang(lang: ILanguage): boolean {
        // this.configuredLangs = this.configuredLangs.filter(x => x.iso639 !== lang.iso639);
        this.languageService.removeLanguage(lang);
        return false;
    }

    onShortcutChange(id: ColumnShortcut) {
        this.columnShortcutEnabled.set(id);
        this.notifyRestartNeeded();

        const settings = this.settingsService.getSettings();
        settings.columnSwitchingWinAlt = id === ColumnShortcut.Win;
        this.settingsService.saveSettings(settings);
    }

    onTimeLineHeaderChange(id: TimeLineHeaderEnum) {
        this.timeLineHeader.set(id);
        this.notifyRestartNeeded();

        const settings = this.settingsService.getSettings();
        settings.timelineHeader = id;
        this.settingsService.saveSettings(settings);
    }

    onTimeLineModeChange(id: TimeLineModeEnum) {
        this.timeLineMode.set(id);
        this.notifyRestartNeeded();

        const settings = this.settingsService.getSettings();
        settings.timelineMode = id;
        this.settingsService.saveSettings(settings);
    }

    onCwPolicyChange(id: ContentWarningPolicyEnum) {
        this.contentWarningPolicy.set(id);
        this.notifyRestartNeeded();

        this.setCwPolicy(id);
    }

    private setCwPolicy(id: ContentWarningPolicyEnum = null, addCw: string = null, removeCw: string = null, hide: string = null) {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        const cwPolicySettings = new ContentWarningPolicy();

        if (id !== null) {
            cwPolicySettings.policy = id;
        } else {
            cwPolicySettings.policy = settings.contentWarningPolicy.policy;
        }

        if (addCw !== null) {
            cwPolicySettings.addCwOnContent = this.splitCwValues(addCw);
        } else {
            cwPolicySettings.addCwOnContent = settings.contentWarningPolicy.addCwOnContent;
        }

        if (removeCw !== null) {
            cwPolicySettings.removeCwOnContent = this.splitCwValues(removeCw);
        } else {
            cwPolicySettings.removeCwOnContent = settings.contentWarningPolicy.removeCwOnContent;
        }

        if (hide !== null) {
            cwPolicySettings.hideCompletlyContent = this.splitCwValues(hide);
        } else {
            cwPolicySettings.hideCompletlyContent = settings.contentWarningPolicy.hideCompletlyContent;
        }

        this.settingsService.saveContentWarningPolicy(cwPolicySettings);
    }

    private splitCwValues(data: string): string[] {
        return data
            .split(';')
            .map((x) => x.trim().toLowerCase())
            .filter((value, index, self) => self.indexOf(value) === index)
            .filter((y) => y !== '');
    }

    private setBridgeInstance(instance: string) {
        const settings = this.settingsService.getSettings();
        settings.twitterBridgeInstance = instance;
        this.settingsService.saveSettings(settings);
    }

    // reload(): boolean {
    //     window.location.reload();
    //     return false;
    // }

    onChange(soundId: string) {
        this.notificationSoundId = soundId;
        const settings = this.settingsService.getSettings();
        settings.notificationSoundFileId = soundId;
        this.settingsService.saveSettings(settings);
    }

    onThemeChange(themeId: number) {
        const castedType = <ThemeTypeEnum>themeId;
        const newTheme = this.themeList().find((x) => x.theme_type == castedType);

        if (newTheme) this.themeService.setTheme(newTheme);
    }

    playNotificationSound(): boolean {
        const soundData = this.notificationSounds()!.find((x) => x.id === this.notificationSoundId);

        const sound = new Howl({
            src: [soundData.path],
        });
        sound.play();

        return false;
    }

    onEnableFreezeAvatarChanged() {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        settings.enableFreezeAvatar = this.enableFreezeAvatarEnabled();
        this.settingsService.saveSettings(settings);
    }

    onDisableGifsAutoplayChanged() {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        settings.disableGifsAutoplay = this.disableGifsAutoplayEnabled();
        this.settingsService.saveSettings(settings);
    }

    onDisableElectronUpdatesNotificationChanged() {
        const settings = this.settingsService.getSettings();
        settings.disableElectronUpdatesNotification = this.disableElectronUpdatesNotificationEnabled();
        this.settingsService.saveSettings(settings);
    }

    onEnableAltLabelChanged() {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        settings.enableAltLabel = this.enableAltLabelEnabled();
        this.settingsService.saveSettings(settings);
    }

    onDisableLangAutodetectChanged() {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        settings.disableLangAutodetec = this.disableLangAutodetectEnabled();
        this.settingsService.saveSettings(settings);
    }

    onDisableAutofocusChanged() {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        settings.disableAutofocus = this.disableAutofocusEnabled();
        this.settingsService.saveSettings(settings);
    }

    onPostEditorAccountSelectorEnabledChanged() {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        settings.postEditorAccountSelectorEnabled = this.postEditorAccountSelectorEnabled();
        this.settingsService.saveSettings(settings);
    }

    onDisableRemoteStatusFetchingChanged() {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        settings.disableRemoteStatusFetching = this.disableRemoteStatusFetchingEnabled();
        this.settingsService.saveSettings(settings);
    }

    onDisableAvatarNotificationsChanged() {
        this.notifyRestartNeeded();
        const settings = this.settingsService.getSettings();
        settings.disableAvatarNotifications = this.disableAvatarNotificationsEnabled();
        this.settingsService.saveSettings(settings);
    }

    onDisableSoundsEnabledChanged() {
        const settings = this.settingsService.getSettings();
        settings.disableSounds = this.disableSoundsEnabled();
        this.settingsService.saveSettings(settings);
    }

    onAutoFollowOnListChanged() {
        const settings = this.settingsService.getSettings();
        settings.autoFollowOnListEnabled = this.autoFollowOnListEnabled();
        this.settingsService.saveSettings(settings);
    }

    onTwitterBridgeEnabledChanged() {
        const settings = this.settingsService.getSettings();
        settings.twitterBridgeEnabled = this.twitterBridgeEnabled();
        this.settingsService.saveSettings(settings);
    }

    isCleanningAll: boolean = false;
    startClearAllLocalData(): boolean {
        this.isCleanningAll = !this.isCleanningAll;
        return false;
    }

    confirmClearAll(): boolean {
        localStorage.clear();
        location.reload();
        return false;
    }

    cancelClearAll(): boolean {
        this.isCleanningAll = false;
        return false;
    }

    readonly isCheckingUpdates = signal<boolean>(false);
    checkForUpdates(): boolean {
        this.isCheckingUpdates.set(true);

        const updateChecks: Promise<unknown>[] = [
            this.serviceWorkersService.checkForUpdates().catch((err) => {
                console.error(err);
            }),
        ];

        if (this.isElectron()) {
            updateChecks.push(
                this.electronUpdateService.checkForUpdates(true).catch((err) => {
                    console.error(err);
                }),
            );
        }

        Promise.all(updateChecks).then(() => {
            this.isCheckingUpdates.set(false);
        });

        return false;
    }

    notifyRestartNeeded() {
        this.notificationService.notifyRestartNotification('Reload to apply changes');
    }

    openTutorial(): boolean {
        localStorage.setItem('tutorial', JSON.stringify(false));
        this.navigationService.closePanel();
        return false;
    }

    openExportDialog(): boolean {
        this.navigationService.openSettingsTransfer(SettingsTransferMode.Export);
        return false;
    }

    openImportDialog(): boolean {
        this.navigationService.openSettingsTransfer(SettingsTransferMode.Import);
        return false;
    }
}

enum ColumnShortcut {
    Ctrl = 1,
    Win = 2,
}
