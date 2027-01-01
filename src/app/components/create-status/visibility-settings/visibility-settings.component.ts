import { Component, ElementRef, OnInit, ChangeDetectionStrategy, inject, input, output, signal, computed } from '@angular/core';

@Component({
    selector: 'app-visibility-settings',
    templateUrl: './visibility-settings.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./visibility-settings.component.scss'],
    host: {
        '(document:click)': 'clickout($event)',
        '(document:keydown.escape)': 'escapePressed()',
    },
})
export class VisibilitySettingsComponent implements OnInit {
    private readonly eRef = inject(ElementRef);

    private init = false;

    public readonly closedEvent = output({ alias: 'closed' });
    public readonly privacySelectedEvent = output<string>({ alias: 'privacySelected' });
    public readonly quotePolicySelectedEvent = output<string>({ alias: 'quotePolicySelected' });

    readonly initialPrivacy = input('Public');
    readonly initialQuotePolicy = input('public');
    readonly quotePolicyAvailable = input(false);

    readonly privacy = signal('Public');
    readonly quotePolicy = signal('public');
    readonly quotePolicyDisabled = computed(() => this.privacy() === 'Follows-only' || this.privacy() === 'DM');

    ngOnInit(): void {
        this.privacy.set(this.initialPrivacy());
        this.quotePolicy.set(this.initialQuotePolicy());

        setTimeout(() => {
            this.init = true;
        }, 0);
    }

    clickout(event: MouseEvent): void {
        if (!this.init) return;

        if (!this.eRef.nativeElement.contains(event.target)) {
            this.closedEvent.emit(null);
        }
    }

    escapePressed(): void {
        this.closedEvent.emit(null);
    }

    onPrivacyChange(event: Event): void {
        const value = (event.target as HTMLSelectElement).value;
        this.privacy.set(value);
        this.privacySelectedEvent.emit(value);
    }

    onQuotePolicyChange(event: Event): void {
        const value = (event.target as HTMLSelectElement).value;
        this.quotePolicy.set(value);
        this.quotePolicySelectedEvent.emit(value);
    }
}
