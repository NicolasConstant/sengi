import {
    Component,
    OnInit,
    ElementRef,
    OnDestroy,
    ChangeDetectionStrategy,
    inject,
    viewChild,
    output,
    input,
    effect,
    signal,
} from '@angular/core';
import { SafeHtml } from '@angular/platform-browser';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTimes, faAngleLeft, faAngleRight } from '@fortawesome/free-solid-svg-icons';
import { HotkeysService, Hotkey } from 'angular2-hotkeys';

import { OpenMediaEvent } from '../../models/common.model';
import { Attachment, PleromaAttachment } from '../../services/models/mastodon.interfaces';

@Component({
    selector: 'app-media-viewer',
    templateUrl: './media-viewer.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./media-viewer.component.scss'],
    host: {
        '(document:keydown)': 'handleKeyboardEvent($event)',
    },
    imports: [FaIconComponent],
})
export class MediaViewerComponent implements OnInit, OnDestroy {
    private readonly hotkeysService = inject(HotkeysService);

    faTimes = faTimes;
    faAngleLeft = faAngleLeft;
    faAngleRight = faAngleRight;

    readonly attachments = signal<AttachmentsWrapper[]>([]);
    readonly html = signal<SafeHtml | undefined>(undefined);

    readonly previousAvailable = signal<boolean>(false);
    readonly nextAvailable = signal<boolean>(false);
    readonly currentIndex = signal<number | undefined>(undefined);

    readonly openedMediaEvent = input<OpenMediaEvent>();
    readonly closeSubject = output<void>();
    readonly myVideo = viewChild<ElementRef>('video');

    constructor() {
        effect(() => {
            const value = this.openedMediaEvent();
            if (!value) return;

            this.attachments.set([]);

            if (value.iframe) {
                this.html.set(value.iframe);
                this.autoplayIframe();
            } else {
                const wrappedAttachments: AttachmentsWrapper[] = [];
                for (let i = 0; i < value.attachments.length; i++) {
                    wrappedAttachments.push(new AttachmentsWrapper(value.attachments[i], i));
                }
                this.attachments.set(wrappedAttachments);

                this.currentIndex.set(value.selectedIndex);
                this.setBrowsing();
            }
        });
    }

    handleKeyboardEvent(event: KeyboardEvent) {
        event.stopPropagation();
        event.preventDefault();

        if (event.key === 'ArrowRight') {
            this.next(event);
        } else if (event.key === 'ArrowLeft') {
            this.previous(event);
        }
    }

    private escapeHotkey = new Hotkey('escape', (event: KeyboardEvent): boolean => {
        this.close();
        return false;
    });

    ngOnInit() {
        this.hotkeysService.add(this.escapeHotkey);
    }

    ngOnDestroy(): void {
        this.hotkeysService.remove(this.escapeHotkey);
    }

    private setBrowsing() {
        const index = this.currentIndex();

        if (index < this.attachments().length - 1) {
            this.nextAvailable.set(true);
        } else {
            this.nextAvailable.set(false);
        }

        if (index > 0) {
            this.previousAvailable.set(true);
        } else {
            this.previousAvailable.set(false);
        }
    }

    private autoplayIframe(): any {
        setTimeout(() => {
            const myVideo = this.myVideo();
            if (myVideo.nativeElement.childNodes[0].src.includes('?')) {
                myVideo.nativeElement.childNodes[0].src += '&autoplay=1&auto_play=1';
            } else {
                myVideo.nativeElement.childNodes[0].src += '?autoplay=1&auto_play=1';
            }
        }, 500);
    }

    close(): boolean {
        this.closeSubject.emit();
        return false;
    }

    blockClick(event: any): boolean {
        event.stopPropagation();
        return false;
    }

    previous(event): boolean {
        event.stopPropagation();
        if (this.currentIndex() <= 0) return false;

        this.currentIndex.update((i) => i - 1);
        this.setBrowsing();

        return false;
    }

    next(event): boolean {
        event.stopPropagation();
        if (this.currentIndex() >= this.openedMediaEvent()!.attachments.length - 1) return false;

        this.currentIndex.update((i) => i + 1);
        this.setBrowsing();

        return false;
    }
}

class AttachmentsWrapper implements Attachment {
    constructor(attachment: Attachment, index: number) {
        this.id = attachment.id;
        this.type = attachment.type;
        this.url = attachment.url;
        this.remote_url = attachment.remote_url;
        this.preview_url = attachment.preview_url;
        this.text_url = attachment.text_url;
        this.meta = attachment.meta;
        this.description = attachment.description;
        this.pleroma = attachment.pleroma;

        this.index = index;
    }

    id: string;
    type: 'image' | 'video' | 'gifv' | 'audio';
    url: string;
    remote_url: string;
    preview_url: string;
    text_url: string;
    meta: any;
    description: string;
    pleroma: PleromaAttachment;

    index: number;
}
