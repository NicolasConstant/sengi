import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VisibilitySettingsComponent } from './visibility-settings.component';

describe('VisibilitySettingsComponent', () => {
    let component: VisibilitySettingsComponent;
    let fixture: ComponentFixture<VisibilitySettingsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({ imports: [VisibilitySettingsComponent] }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(VisibilitySettingsComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        fixture.detectChanges();
        expect(component).toBeTruthy();
    });

    it('should initialize both settings from its inputs', () => {
        fixture.componentRef.setInput('initialPrivacy', 'DM');
        fixture.componentRef.setInput('initialQuotePolicy', 'nobody');
        fixture.componentRef.setInput('quotePolicyAvailable', true);
        fixture.detectChanges();

        expect(component.privacy()).toBe('DM');
        expect(component.quotePolicy()).toBe('nobody');
        expect(component.quotePolicyAvailable()).toBe(true);
    });

    it('should disable the quote policy for followers-only and direct posts', () => {
        fixture.detectChanges();

        component.privacy.set('Follows-only');
        expect(component.quotePolicyDisabled()).toBe(true);

        component.privacy.set('DM');
        expect(component.quotePolicyDisabled()).toBe(true);

        component.privacy.set('Public');
        expect(component.quotePolicyDisabled()).toBe(false);

        component.privacy.set('Unlisted');
        expect(component.quotePolicyDisabled()).toBe(false);
    });

    it('should emit the selected privacy', () => {
        fixture.detectChanges();

        let emitted: string;
        component.privacySelectedEvent.subscribe((privacy: string) => {
            emitted = privacy;
        });

        component.onPrivacyChange({ target: { value: 'Unlisted' } } as unknown as Event);

        expect(emitted).toBe('Unlisted');
        expect(component.privacy()).toBe('Unlisted');
    });

    it('should emit the selected quote policy', () => {
        fixture.detectChanges();

        let emitted: string;
        component.quotePolicySelectedEvent.subscribe((policy: string) => {
            emitted = policy;
        });

        component.onQuotePolicyChange({ target: { value: 'followers' } } as unknown as Event);

        expect(emitted).toBe('followers');
        expect(component.quotePolicy()).toBe('followers');
    });

    it('should close on outside click once initialized', async () => {
        fixture.detectChanges();

        let closed = false;
        component.closedEvent.subscribe(() => {
            closed = true;
        });

        component.clickout({ target: document.body } as unknown as MouseEvent);
        expect(closed).toBe(false);

        await new Promise((resolve) => setTimeout(resolve, 10));

        component.clickout({ target: document.body } as unknown as MouseEvent);
        expect(closed).toBe(true);
    });

    it('should not close when clicking inside the panel', async () => {
        fixture.detectChanges();

        let closed = false;
        component.closedEvent.subscribe(() => {
            closed = true;
        });

        await new Promise((resolve) => setTimeout(resolve, 10));

        component.clickout({ target: fixture.nativeElement.querySelector('select') } as unknown as MouseEvent);
        expect(closed).toBe(false);
    });

    it('should close on escape', () => {
        fixture.detectChanges();

        let closed = false;
        component.closedEvent.subscribe(() => {
            closed = true;
        });

        component.escapePressed();

        expect(closed).toBe(true);
    });
});
