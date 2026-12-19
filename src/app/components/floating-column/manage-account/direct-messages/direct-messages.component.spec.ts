import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DirectMessagesComponent } from './direct-messages.component';

describe.skip('DirectMessagesComponent', () => {
    let component: DirectMessagesComponent;
    let fixture: ComponentFixture<DirectMessagesComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [DirectMessagesComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(DirectMessagesComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
