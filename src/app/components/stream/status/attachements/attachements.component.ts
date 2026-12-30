import { Component, OnInit, Input, ElementRef, ChangeDetectionStrategy, inject, viewChild, signal } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faPlay, faPause, faExpand, faVolumeUp, faVolumeMute } from '@fortawesome/free-solid-svg-icons';

import { Attachment, PleromaAttachment } from '../../../../services/models/mastodon.interfaces';
import { NavigationService } from '../../../../services/navigation.service';
import { OpenMediaEvent } from '../../../../models/common.model';
import { AttachementImageComponent } from './attachement-image/attachement-image.component';
import { FreezeVideoOffscreenDirective } from '../../../../directives/freeze-video-offscreen.directive';

@Component({
    selector: 'app-attachements',
    templateUrl: './attachements.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./attachements.component.scss'],
    imports: [AttachementImageComponent, FaIconComponent, FreezeVideoOffscreenDirective],
})
export class AttachementsComponent implements OnInit {
    private readonly navigationService = inject(NavigationService);

    readonly imageAttachments = signal<Attachment[]>([]);
    readonly videoAttachments = signal<Attachment[]>([]);
    readonly audioAttachments = signal<AudioAttachment[]>([]);
    readonly volume = signal(100);

    private _attachments: Attachment[];

    faPlay = faPlay;
    faPause = faPause;
    faExpand = faExpand;
    faVolumeUp = faVolumeUp;
    faVolumeMute = faVolumeMute;

    isPlaying: boolean = false;
    isMuted: boolean = false;

    @Input()
    set attachments(value: Attachment[]) {
        this.imageAttachments.set([]);
        this.videoAttachments.set([]);
        this.audioAttachments.set([]);

        this._attachments = value;
        this.setAttachments(value);
    }
    get attachments(): Attachment[] {
        return this._attachments;
    }

    readonly videoplayer = viewChild<ElementRef>('videoPlayer');

    ngOnInit() {}

    private setAttachments(att: Attachment[]) {
        att.forEach((a) => {
            if (a.type === 'image' || a.type === 'gifv') {
                this.imageAttachments.update((arr) => [...arr, a]);
            } else if (a.type === 'video') {
                this.videoAttachments.update((arr) => [...arr, a]);
            } else if (a.type === 'audio') {
                this.audioAttachments.update((arr) => [...arr, new AudioAttachment(a)]);
            }
        });
    }

    attachmentSelected(type: 'image' | 'video', index: number): boolean {
        let openMediaEvent: OpenMediaEvent;
        if (type === 'image') {
            openMediaEvent = new OpenMediaEvent(index, this.imageAttachments(), null);
        } else if (type === 'video') {
            openMediaEvent = new OpenMediaEvent(index, this.videoAttachments(), null);
        }

        this.navigationService.openMedia(openMediaEvent);
        return false;
    }

    private getVideo(): HTMLVideoElement {
        return this.videoplayer().nativeElement;
    }

    onPlay(): boolean {
        if (!this.isPlaying) {
            this.getVideo().play();
        } else {
            this.getVideo().pause();
        }

        this.isPlaying = !this.isPlaying;
        return false;
    }

    onExpand(): boolean {
        if (!this.isMuted) {
            this.onMute();
        }

        if (this.isPlaying) {
            this.onPlay();
        }

        this.attachmentSelected('video', 0);
        return false;
    }

    onMute(): boolean {
        this.isMuted = !this.isMuted;
        const video = this.getVideo();
        if (!this.isMuted && this.volume() === 0) {
            this.volume.set(100);
            video.volume = 1;
        }
        video.muted = this.isMuted;
        return false;
    }

    onVolumeChange(event: Event): void {
        const level = (event.target as HTMLInputElement).valueAsNumber;
        this.volume.set(level);
        const video = this.getVideo();
        video.volume = level / 100;
        this.isMuted = level === 0;
        video.muted = this.isMuted;
    }
}

class AudioAttachment implements Attachment {
    constructor(att: Attachment) {
        this.id = att.id;
        this.type = att.type;
        this.url = att.url;
        this.remote_url = att.remote_url;
        this.preview_url = att.preview_url;
        this.text_url = att.text_url;
        this.meta = att.meta;
        this.description = att.description;
        this.pleroma = att.pleroma;

        this.setAudioData(att);
    }

    setAudioData(att: Attachment): any {
        if (att.meta && att.meta.audio_encode) {
            this.audioType = `audio/${att.meta.audio_encode}`;
        } else if (att.pleroma && att.pleroma.mime_type) {
            this.audioType = att.pleroma.mime_type;
        }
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

    audioType: string;
}
