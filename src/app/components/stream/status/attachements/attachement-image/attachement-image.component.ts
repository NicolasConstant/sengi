import { Component, OnInit, Input, ChangeDetectionStrategy, inject, input, output, signal, ElementRef, viewChild } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faLink, faExternalLinkAlt } from '@fortawesome/free-solid-svg-icons';

import { SettingsService } from '../../../../../services/settings.service';
import { Attachment } from '../../../../../services/models/mastodon.interfaces';
import { StatusWrapper } from '../../../../../models/common.model';
import { OpenThreadEvent } from '../../../../../services/tools.service';
import { EnsureHttpsPipe } from '../../../../../pipes/ensure-https.pipe';
import { FreezeVideoOffscreenDirective } from '../../../../../directives/freeze-video-offscreen.directive';

@Component({
    selector: 'app-attachement-image',
    templateUrl: './attachement-image.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./attachement-image.component.scss'],
    imports: [FaIconComponent, EnsureHttpsPipe, FreezeVideoOffscreenDirective],
})
export class AttachementImageComponent implements OnInit {
    private readonly settingsService = inject(SettingsService);

    faLink = faLink;
    faExternalLinkAlt = faExternalLinkAlt;
    readonly displayAltLabel = signal<boolean>(false);
    readonly disableGifsAutoplay = signal<boolean>(false);
    readonly gifPlayer = viewChild<ElementRef>('gifPlayer');

    @Input() attachment: Attachment;
    readonly status = input<StatusWrapper>();
    readonly openEvent = output<void>();
    readonly browseThreadEvent = output<OpenThreadEvent>();

    constructor() {
        const settings = this.settingsService.getSettings();
        this.displayAltLabel.set(settings.enableAltLabel);
        this.disableGifsAutoplay.set(settings.disableGifsAutoplay);
    }

    ngOnInit() {}

    playGif(): void {
        const player = this.gifPlayer();
        if (player) player.nativeElement.play();
    }

    pauseGif(): void {
        const player = this.gifPlayer();
        if (player) player.nativeElement.pause();
    }

    attachmentSelected(): boolean {
        this.openEvent.emit();
        return false;
    }

    openExternal(): boolean {
        window.open(this.attachment.url, '_blank');
        return false;
    }

    openStatus(): boolean {
        const status = this.status();
        if (!status) return false;

        const openThreadEvent = new OpenThreadEvent(status.status, status.provider);
        this.browseThreadEvent.emit(openThreadEvent);

        return false;
    }
}
