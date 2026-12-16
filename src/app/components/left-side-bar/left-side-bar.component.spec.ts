import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LeftSideBarComponent } from './left-side-bar.component';

describe.skip('LeftSideBarComponent', () => {
    let component: LeftSideBarComponent;
    let fixture: ComponentFixture<LeftSideBarComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [LeftSideBarComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(LeftSideBarComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
