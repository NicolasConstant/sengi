import { Component, OnInit, ChangeDetectionStrategy, inject, signal } from '@angular/core';

import { ToolsService } from '../../../services/tools.service';
import { MastodonWrapperService } from '../../../services/mastodon-wrapper.service';
import { NotificationService } from '../../../services/notification.service';

@Component({
    selector: 'app-thankyou-tutorial',
    templateUrl: './thankyou-tutorial.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['../tutorial-enhanced.component.scss', './thankyou-tutorial.component.scss'],
})
export class ThankyouTutorialComponent implements OnInit {
    private readonly notificationService = inject(NotificationService);
    private readonly mastodonService = inject(MastodonWrapperService);
    private readonly toolsService = inject(ToolsService);

    readonly followingDisabled = signal<boolean>(false);

    ngOnInit() {}

    follow(): boolean {
        if (this.followingDisabled()) return;
        this.followingDisabled.set(true);

        const accounts = this.toolsService.getAllAccounts();
        for (const acc of accounts) {
            this.toolsService
                .findAccount(acc, '@sengi_app@mastodon.social')
                .then((sengi) => {
                    return this.mastodonService.follow(acc, sengi);
                })
                .catch((err) => {
                    this.followingDisabled.set(false);
                    this.notificationService.notifyHttpError(err, acc);
                });
        }

        return false;
    }
}
