import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HotkeysService } from 'angular2-hotkeys';

import { NotificationService } from '../../services/notification.service';
import { SettingsTransferMode } from '../../services/settings-transfer.service';
import { SettingsTransferDialogComponent } from './settings-transfer-dialog.component';

describe('SettingsTransferDialogComponent', () => {
    let component: SettingsTransferDialogComponent;
    let fixture: ComponentFixture<SettingsTransferDialogComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [SettingsTransferDialogComponent],
            providers: [
                { provide: HotkeysService, useValue: { add: () => {}, remove: () => {} } },
                { provide: NotificationService, useValue: { notify: () => {} } },
            ],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(SettingsTransferDialogComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('mode', SettingsTransferMode.Export);
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should not allow export confirmation without a password', () => {
        component.password.set('');
        component.passwordConfirmation.set('');
        expect(component.canConfirm()).toBe(false);
    });

    it('should not allow export confirmation when the passwords do not match', () => {
        component.password.set('first password');
        component.passwordConfirmation.set('second password');
        expect(component.canConfirm()).toBe(false);
    });

    it('should flag mismatched passwords in export mode', () => {
        component.password.set('first password');
        component.passwordConfirmation.set('second password');
        expect(component.passwordMismatch()).toBe(true);
    });

    it('should not flag a mismatch while the confirmation is still empty', () => {
        component.password.set('first password');
        component.passwordConfirmation.set('');
        expect(component.passwordMismatch()).toBe(false);
    });

    it('should not flag a mismatch in import mode', () => {
        fixture.componentRef.setInput('mode', SettingsTransferMode.Import);
        component.password.set('first password');
        component.passwordConfirmation.set('second password');
        expect(component.passwordMismatch()).toBe(false);
    });

    it('should allow export confirmation when the passwords match', () => {
        component.password.set('the password');
        component.passwordConfirmation.set('the password');
        expect(component.canConfirm()).toBe(true);
    });

    it('should not allow import confirmation without a selected file', () => {
        fixture.componentRef.setInput('mode', SettingsTransferMode.Import);
        component.password.set('the password');
        component.selectedFile.set(undefined);
        expect(component.canConfirm()).toBe(false);
    });

    it('should allow import confirmation with a selected file and a password', () => {
        fixture.componentRef.setInput('mode', SettingsTransferMode.Import);
        component.password.set('the password');
        component.onFileSelected(fakeFileEvent());

        expect(component.selectedFile()).toBeDefined();
        expect(component.canConfirm()).toBe(true);
    });

    it('should not start processing when confirmation is not allowed', () => {
        component.password.set('');
        component.confirm();
        expect(component.isProcessing()).toBe(false);
    });

    it('should emit close when closed', () => {
        let closed = false;
        component.closeSubject.subscribe(() => (closed = true));

        component.close();
        expect(closed).toBe(true);
    });
});

function fakeFileEvent(): any {
    const file = new File(['{}'], 'sengi-settings-backup.json', { type: 'application/json' });
    return { target: { files: [file] } };
}
