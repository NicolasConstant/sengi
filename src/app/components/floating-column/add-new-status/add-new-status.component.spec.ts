import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddNewAccountComponent } from '../add-new-account/add-new-account.component';

describe.skip('AddNewAccountComponent', () => {
    let component: AddNewAccountComponent;
    let fixture: ComponentFixture<AddNewAccountComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [AddNewAccountComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(AddNewAccountComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
