import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MyAccountComponent } from './my-account.component';

describe.skip('MyAccountComponent', () => {
    let component: MyAccountComponent;
    let fixture: ComponentFixture<MyAccountComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [MyAccountComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(MyAccountComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
