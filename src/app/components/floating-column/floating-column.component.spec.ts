import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FloatingColumnComponent } from './floating-column.component';
import { NavigationService, OpenLeftPanelEvent, LeftPanelType } from '../../services/navigation.service';
import { StatusWrapper } from '../../models/common.model';
import { AccountInfo } from '../../states/accounts.state';
import { Status } from '../../services/models/mastodon.interfaces';

describe('FloatingColumnComponent', () => {
    let component: FloatingColumnComponent;
    let fixture: ComponentFixture<FloatingColumnComponent>;
    let navigationService: NavigationService;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [FloatingColumnComponent],
            providers: [NavigationService],
        })
            .overrideComponent(FloatingColumnComponent, { set: { template: '' } })
            .compileComponents();

        fixture = TestBed.createComponent(FloatingColumnComponent);
        component = fixture.componentInstance;
        navigationService = TestBed.inject(NavigationService);
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('opens the new status panel', () => {
        navigationService.activatedPanelSubject.next(new OpenLeftPanelEvent(LeftPanelType.CreateNewStatus));

        expect(component.openPanel()).toBe('createNewStatus');
    });

    it('keeps the new status panel open and loads the quoted status', () => {
        navigationService.activatedPanelSubject.next(new OpenLeftPanelEvent(LeftPanelType.CreateNewStatus));
        expect(component.openPanel()).toBe('createNewStatus');

        const statusWrapper = createStatusWrapper('quoted-id');
        navigationService.quote(statusWrapper);

        expect(component.openPanel()).toBe('createNewStatus');
        expect(component.quotedStatus()).toBe(statusWrapper);
    });

    it('keeps the new status panel open and loads the redrafted status', () => {
        navigationService.activatedPanelSubject.next(new OpenLeftPanelEvent(LeftPanelType.CreateNewStatus));
        expect(component.openPanel()).toBe('createNewStatus');

        const statusWrapper = createStatusWrapper('redrafted-id');
        navigationService.redraft(statusWrapper);

        expect(component.openPanel()).toBe('createNewStatus');
        expect(component.redraftedStatus()).toBe(statusWrapper);
    });

    it('toggles the new status panel closed for a plain open event', () => {
        navigationService.activatedPanelSubject.next(new OpenLeftPanelEvent(LeftPanelType.CreateNewStatus));
        expect(component.openPanel()).toBe('createNewStatus');

        navigationService.activatedPanelSubject.next(new OpenLeftPanelEvent(LeftPanelType.CreateNewStatus));

        expect(component.openPanel()).toBe('');
    });

    function createStatusWrapper(id: string): StatusWrapper {
        const account = new AccountInfo();
        account.id = id;
        account.username = 'user';
        account.instance = 'mastodon.social';
        const status = { id: id } as Status;
        return new StatusWrapper(status, account, false, false);
    }
});
