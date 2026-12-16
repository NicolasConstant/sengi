import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActionBarComponent } from './action-bar.component';

describe.skip('ActionBarComponent', () => {
    let component: ActionBarComponent;
    let fixture: ComponentFixture<ActionBarComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [ActionBarComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(ActionBarComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
