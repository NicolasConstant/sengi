import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AutosuggestComponent } from './autosuggest.component';

describe.skip('AutosuggestComponent', () => {
    let component: AutosuggestComponent;
    let fixture: ComponentFixture<AutosuggestComponent>;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [AutosuggestComponent],
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(AutosuggestComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
