import { Component, OnInit, Input, ElementRef, ChangeDetectionStrategy, inject, viewChild, signal } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { faPlay, faExpand, faExternalLinkAlt } from '@fortawesome/free-solid-svg-icons';
import { faFileAlt } from '@fortawesome/free-regular-svg-icons';

import { Card } from '../../../../services/models/mastodon.interfaces';
import { NavigationService } from '../../../../services/navigation.service';
import { OpenMediaEvent } from '../../../../models/common.model';
import { EnsureHttpsPipe } from '../../../../pipes/ensure-https.pipe';

@Component({
    selector: 'app-card',
    templateUrl: './card.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./card.component.scss'],
    imports: [FaIconComponent, EnsureHttpsPipe],
})
export class CardComponent implements OnInit {
    private readonly navigationService = inject(NavigationService);
    private readonly sanitizer = inject(DomSanitizer);

    faPlay = faPlay;
    faExpand = faExpand;
    faFileAlt = faFileAlt;
    faExternalLinkAlt = faExternalLinkAlt;

    @Input() card: Card;
    readonly myVideo = viewChild<ElementRef>('video');

    readonly host = signal<string | undefined>(undefined);
    readonly previewImageNotFound = signal(false);
    html: SafeHtml;
    showHtml: boolean;

    ngOnInit() {
        this.host.set(this.card.url.replace('https://', '').replace('http://', '').split('/')[0]);
    }

    private sanitize(card: Card): SafeHtml {
        if (!card.html) return null;

        let html = card.html.replace(`width="${card.width}"`, '');
        html = html.replace(`height="${card.height}"`, '');
        html = html.replace(`<iframe `, '<iframe allow="autoplay" style="width:100%; height:100%;"');
        return this.sanitizer.bypassSecurityTrustHtml(html);
    }

    play(): boolean {
        this.html = this.sanitize(this.card);
        this.showHtml = true;

        setTimeout(() => {
            const myVideo = this.myVideo();
            if (myVideo.nativeElement.childNodes[0].src.includes('?')) {
                myVideo.nativeElement.childNodes[0].src += '&autoplay=1&auto_play=1';
            } else {
                myVideo.nativeElement.childNodes[0].src += '?autoplay=1&auto_play=1';
            }
        }, 500);
        return false;
    }

    expand(): boolean {
        this.html = this.sanitize(this.card);

        const openMedia = new OpenMediaEvent(null, null, this.html);
        this.navigationService.openMedia(openMedia);

        return false;
    }
}
