import { Component, OnInit, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';

import { NotificationService, NotificationData } from '../../services/notification.service';


@Component({
    selector: 'app-notification-hub',
    templateUrl: './notification-hub.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./notification-hub.component.scss'],
    imports: [NgClass]
})
export class NotificationHubComponent implements OnInit {
    private notificationService = inject(NotificationService);

    readonly notifications = signal<NotificationWrapper[]>([]);

    ngOnInit() {
        this.notificationService.notifactionStream.subscribe((notification: NotificationData) => {
            const alreadyExistingNotification = this.notifications().find(x => x.avatar === notification.avatar && x.message === notification.message);

            if (alreadyExistingNotification) {
                alreadyExistingNotification.count++;
                this.notifications.update(arr => [...arr]); //TODO: check this
            } else {
                this.notifications.update(arr => {
                    const copy = [...arr, new NotificationWrapper(notification)];
                    if (copy.length > 3) {
                        copy.length = 3;
                    }
                    return copy;
                });

                setTimeout(() => {
                    this.notifications.update(arr => arr.filter(x => x.id !== notification.id));
                }, 5000);
            }
        });

        //this.autoSubmit();       
    }
    
    // autoSubmit(): any {
    //     //this.notificationService.notify("test message", true);

    //     setTimeout(() => {
    //         this.autoSubmit();
    //     }, 1500);
    // }

    onClick(notification: NotificationData): void{
        this.notifications.update(arr => arr.filter(x => x.id !== notification.id));
    }
}

class NotificationWrapper extends NotificationData {
    constructor(data: NotificationData) {
        super(data.avatar, data.errorCode, data.message, data.isError);        
    }

    count = 1;
}