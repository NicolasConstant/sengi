import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AttachementsComponent } from './attachements.component';

describe.skip('AttachementsComponent', () => {
    let component: AttachementsComponent;
    let fixture: ComponentFixture<AttachementsComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [AttachementsComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(AttachementsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
