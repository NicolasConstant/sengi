import { Component, OnInit, ChangeDetectionStrategy, output, signal } from '@angular/core';
import { NotificationsTutorialComponent } from './notifications-tutorial/notifications-tutorial.component';
import { LabelsTutorialComponent } from './labels-tutorial/labels-tutorial.component';
import { ThankyouTutorialComponent } from './thankyou-tutorial/thankyou-tutorial.component';

@Component({
    selector: 'app-tutorial-enhanced',
    templateUrl: './tutorial-enhanced.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./tutorial-enhanced.component.scss'],
    imports: [NotificationsTutorialComponent, LabelsTutorialComponent, ThankyouTutorialComponent],
})
export class TutorialEnhancedComponent implements OnInit {
    readonly closeEvent = output<void>();

    readonly previousAvailable = signal(false);
    readonly nextAvailable = signal(true);
    readonly index = signal(0);
    readonly tutorialEnded = signal(false);
    private maxIndex = 3;

    constructor() {}

    ngOnInit() {}

    close(): boolean {
        this.closeEvent.emit();
        return false;
    }

    previous(): boolean {
        if (this.index() > 0) {
            this.index.update((i) => i - 1);
            this.checkState();
        }
        return false;
    }

    next(): boolean {
        this.index.update((i) => i + 1);
        this.checkState();
        return false;
    }

    private checkState() {
        if (this.index() >= this.maxIndex - 1) {
            this.tutorialEnded.set(true);
        } else {
            this.tutorialEnded.set(false);
        }

        if (this.index() === 0) {
            this.previousAvailable.set(false);
        } else {
            this.previousAvailable.set(true);
        }

        if (this.index() === this.maxIndex) {
            this.close();
        }
    }
}
