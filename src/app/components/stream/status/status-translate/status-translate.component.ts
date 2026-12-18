import { Component, OnDestroy, OnInit, ChangeDetectionStrategy, inject, input, output, signal } from '@angular/core';
import { Subscription } from 'rxjs';

import { StatusWrapper } from '../../../../models/common.model';
import { ILanguage } from '../../../../states/settings.state';
import { LanguageService } from '../../../../services/language.service';
import { InstancesInfoService } from '../../../../services/instances-info.service';
import { MastodonWrapperService } from '../../../../services/mastodon-wrapper.service';
import { Translation } from '../../../../services/models/mastodon.interfaces';
import { NotificationService } from '../../../../services/notification.service';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
    selector: 'app-status-translate',
    templateUrl: './status-translate.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./status-translate.component.scss'],
})
export class StatusTranslateComponent implements OnInit, OnDestroy {
    private readonly mastodonWrapperService = inject(MastodonWrapperService);
    private readonly languageService = inject(LanguageService);
    private readonly instancesInfoService = inject(InstancesInfoService);
    private readonly notificationService = inject(NotificationService);

    private languageSub: Subscription;
    private languagesSub: Subscription;
    private loadedTranslation: Translation;

    selectedLanguage: ILanguage;
    configuredLanguages: ILanguage[] = [];

    readonly isTranslationAvailable = signal<boolean>(false);
    readonly showTranslationButton = signal<boolean>(true);
    readonly translatedBy = signal<string | undefined>(undefined);

    readonly status = input<StatusWrapper>();
    readonly translation = output<Translation>();

    ngOnInit() {
        this.languageSub = this.languageService.selectedLanguageChanged.subscribe((l) => {
            if (l) {
                this.selectedLanguage = l;
                this.analyseAvailability();
            }
        });

        this.languagesSub = this.languageService.configuredLanguagesChanged.subscribe((l) => {
            if (l) {
                this.configuredLanguages = l;
                this.analyseAvailability();
            }
        });
    }

    ngOnDestroy(): void {
        if (this.languageSub) this.languageSub.unsubscribe();
        if (this.languagesSub) this.languagesSub.unsubscribe();
    }

    private analyseAvailability() {
        const status = this.status();
        this.instancesInfoService
            .getTranslationAvailability(status.provider)
            .then((canTranslate) => {
                if (
                    canTranslate &&
                    !status.isRemote &&
                    status.status.language &&
                    this.configuredLanguages.length > 0 &&
                    this.configuredLanguages.findIndex((x) => x.iso639 === status.status.language) === -1
                ) {
                    this.isTranslationAvailable.set(true);
                } else {
                    this.isTranslationAvailable.set(false);
                }
            })
            .catch((err) => {
                console.error(err);
                this.isTranslationAvailable.set(false);
            });
    }

    translate(): boolean {
        if (this.loadedTranslation) {
            this.translation.emit(this.loadedTranslation);
            this.showTranslationButton.set(false);
            return false;
        }

        const status = this.status();
        this.mastodonWrapperService
            .translate(status.provider, status.status.id, this.selectedLanguage.iso639)
            .then((x) => {
                this.loadedTranslation = x;
                this.translation.emit(x);
                this.translatedBy.set(x.provider);
                this.showTranslationButton.set(false);
            })
            .catch((err: HttpErrorResponse) => {
                console.error(err);
                this.notificationService.notifyHttpError(err, this.status().provider);
            });
        return false;
    }

    revertTranslation(): boolean {
        const status = this.status();
        const revertTranslate: Translation = {
            content: status.status.content,
            language: this.loadedTranslation.detected_source_language,
            detected_source_language: this.loadedTranslation.language,
            provider: this.loadedTranslation.provider,
            spoiler_text: status.status.spoiler_text,
        };
        this.translation.emit(revertTranslate);

        this.showTranslationButton.set(true);
        return false;
    }
}
