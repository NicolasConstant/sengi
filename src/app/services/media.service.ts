import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import { AccountInfo } from '../states/accounts.state';
import { Attachment } from './models/mastodon.interfaces';
import { MastodonWrapperService } from './mastodon-wrapper.service';
import { NotificationService } from './notification.service';

@Injectable({
    providedIn: 'root',
})
export class MediaService {
    private readonly notificationService = inject(NotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);

    mediaSubject: BehaviorSubject<MediaWrapper[]> = new BehaviorSubject<MediaWrapper[]>([]);
    fileCache: { [url: string]: File } = {};

    uploadMedia(account: AccountInfo, files: File[]) {
        for (const file of files) {
            this.postMedia(account, file);
        }
    }

    private postMedia(account: AccountInfo, file: File) {
        const uniqueId = `${file.name}${file.size}${Math.random()}`;
        const wrapper = new MediaWrapper(uniqueId, file, null);

        const medias = [...this.mediaSubject.value, wrapper];
        if (medias.length > 4) {
            medias.splice(0, 1);
        }
        this.mediaSubject.next(medias);

        this.mastodonService
            .uploadMediaAttachment(account, file, null)
            .then((attachment: Attachment) => {
                this.fileCache[attachment.url] = file;
                const currentMedias = this.mediaSubject.value;
                const currentMedia = currentMedias.filter((x) => x.id === uniqueId)[0];
                if (currentMedia) {
                    currentMedia.attachment = attachment;
                    this.mediaSubject.next(currentMedias.map((x) => (x.id === uniqueId ? this.cloneWrapper(x) : x)));
                }
            })
            .catch((err) => {
                this.remove(wrapper);
                this.notificationService.notifyHttpError(err, account);
            });
    }

    loadMedia(attachments: Attachment[]) {
        this.mediaSubject.next(this.createWrappers(attachments, true));
    }

    loadRedraftedMedia(attachments: Attachment[]) {
        this.mediaSubject.next(this.createWrappers(attachments, false));
    }

    private createWrappers(attachments: Attachment[], isEdited: boolean): MediaWrapper[] {
        const wrappers: MediaWrapper[] = [];

        for (const att of attachments) {
            const uniqueId = `${att.id}${Math.random()}`;
            const wrapper = new MediaWrapper(uniqueId, null, att);
            wrapper.description = att.description;
            wrapper.isEdited = isEdited;
            wrappers.push(wrapper);
        }

        return wrappers;
    }

    update(account: AccountInfo, media: MediaWrapper): Promise<void> {
        if (media.attachment.description === media.description) return;

        if (media.isEdited) {
            media.attachment.description = media.description;

            const medias = this.mediaSubject.value;
            const updatedMedia = medias.filter((x) => x.id === media.id)[0];
            updatedMedia.attachment.description = media.attachment.description;
            this.mediaSubject.next(medias.map((x) => (x.id === media.id ? this.cloneWrapper(x) : x)));
        } else {
            return this.mastodonService
                .updateMediaAttachment(account, media.attachment.id, media.description)
                .then((att: Attachment) => {
                    const medias = this.mediaSubject.value;
                    const updatedMedia = medias.filter((x) => x.id === media.id)[0];
                    updatedMedia.attachment.description = att.description;
                    this.mediaSubject.next(medias.map((x) => (x.id === media.id ? this.cloneWrapper(x) : x)));
                })
                .catch((err) => {
                    this.notificationService.notifyHttpError(err, account);
                });
        }
    }

    async retrieveUpToDateMedia(account: AccountInfo): Promise<MediaWrapper[]> {
        const allMedia = this.mediaSubject.value;
        const allPromises: Promise<any>[] = [];

        for (const m of allMedia) {
            const t = this.update(account, m);
            allPromises.push(t);
        }

        await Promise.all(allPromises);

        return allMedia;
    }

    remove(media: MediaWrapper) {
        const medias = this.mediaSubject.value;
        const filteredMedias = medias.filter((x) => x.id !== media.id);
        this.mediaSubject.next(filteredMedias);
    }

    clearMedia() {
        this.mediaSubject.next([]);
    }

    private cloneWrapper(wrapper: MediaWrapper): MediaWrapper {
        const clone = new MediaWrapper(wrapper.id, wrapper.file, wrapper.attachment);
        clone.description = wrapper.description;
        clone.isMigrating = wrapper.isMigrating;
        clone.isEdited = wrapper.isEdited;
        return clone;
    }

    migrateMedias(account: AccountInfo) {
        const medias = this.mediaSubject.value;
        medias.forEach((media) => {
            if (!media.isEdited && media.file) {
                media.isMigrating = true;
            }
        });
        this.mediaSubject.next(medias.map((x) => (x.isEdited || !x.file ? x : this.cloneWrapper(x))));

        for (const media of medias) {
            if (media.isEdited || !media.file) continue;

            this.mastodonService
                .uploadMediaAttachment(account, media.file, media.description)
                .then((attachment: Attachment) => {
                    this.fileCache[attachment.url] = media.file;
                    const currentMedias = this.mediaSubject.value;
                    const currentMedia = currentMedias.filter((x) => x.id === media.id)[0];
                    if (currentMedia) {
                        currentMedia.attachment = attachment;
                        currentMedia.isMigrating = false;
                        this.mediaSubject.next(currentMedias.map((x) => (x.id === media.id ? this.cloneWrapper(x) : x)));
                    }
                })
                .catch((err) => {
                    this.remove(media);
                    this.notificationService.notifyHttpError(err, account);
                });
        }
    }
}

export class MediaWrapper {
    constructor(
        public id: string,
        public file: File,
        attachment: Attachment,
    ) {
        this.attachment = attachment;
    }

    private _attachment: Attachment;
    public get attachment(): Attachment {
        return this._attachment;
    }

    public set attachment(value: Attachment) {
        if (value && value.meta && value.meta.audio_encode) {
            this.audioType = `audio/${value.meta.audio_encode}`;
        } else if (value && value.pleroma && value.pleroma.mime_type) {
            this.audioType = value.pleroma.mime_type;
        }

        this._attachment = value;
    }

    public description: string;
    public isMigrating: boolean;
    public audioType: string;

    public isEdited: boolean;
}
