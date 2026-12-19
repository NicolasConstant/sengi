import { Component, OnInit, ElementRef, ChangeDetectionStrategy, inject, signal, output } from '@angular/core';
import { PickerComponent } from '@ctrl/ngx-emoji-mart';

import { ToolsService } from '../../../services/tools.service';
import { NotificationService } from '../../../services/notification.service';
import { Emoji } from '../../../services/models/mastodon.interfaces';

@Component({
    selector: 'app-emoji-picker',
    templateUrl: './emoji-picker.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./emoji-picker.component.scss'],
    host: { '(document:click)': 'clickout($event)' },
    imports: [PickerComponent],
})
export class EmojiPickerComponent implements OnInit {
    private notificationService = inject(NotificationService);
    private toolsService = inject(ToolsService);
    private eRef = inject(ElementRef);

    private init = false;

    public readonly closedEvent = output({ alias: 'closed' });
    public readonly emojiSelectedEvent = output<string>({ alias: 'emojiSelected' });

    readonly customEmojis = signal<PickerCustomEmoji[]>([]);
    readonly loaded = signal<boolean>(false);

    clickout(event) {
        if (!this.init) return;

        if (!this.eRef.nativeElement.contains(event.target)) {
            this.closedEvent.emit(null);
        }
    }

    ngOnInit() {
        const currentAccount = this.toolsService.getSelectedAccounts()[0];
        this.toolsService
            .getCustomEmojis(currentAccount)
            .then((emojis) => {
                this.customEmojis.set(emojis.map((x) => this.convertEmoji(x)));
            })
            .catch((err) => {
                this.notificationService.notifyHttpError(err, currentAccount);
            })
            .then(() => {
                this.loaded.set(true);
            });

        setTimeout(() => {
            this.init = true;
        }, 0);
    }

    private convertEmoji(emoji: Emoji): PickerCustomEmoji {
        return new PickerCustomEmoji(emoji.shortcode, [emoji.shortcode], emoji.shortcode, [emoji.shortcode], emoji.url);
    }

    emojiSelected(select: any): boolean {
        if (select.emoji.custom) {
            this.emojiSelectedEvent.emit(select.emoji.colons);
        } else {
            this.emojiSelectedEvent.emit(select.emoji.native);
        }
        return false;
    }
}

class PickerCustomEmoji {
    constructor(
        public name: string,
        public shortNames: string[],
        public text: string,
        public keywords: string[],
        public imageUrl: string,
    ) {}
}
