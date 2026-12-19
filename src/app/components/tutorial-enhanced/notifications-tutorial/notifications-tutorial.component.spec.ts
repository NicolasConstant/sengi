import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NotificationsTutorialComponent } from './notifications-tutorial.component';

describe.skip('NotificationsTutorialComponent', () => {
    let component: NotificationsTutorialComponent;
    let fixture: ComponentFixture<NotificationsTutorialComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [NotificationsTutorialComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(NotificationsTutorialComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
