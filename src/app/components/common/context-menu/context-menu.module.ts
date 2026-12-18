import { CommonModule } from '@angular/common';
import { ModuleWithProviders, NgModule } from '@angular/core';
import { OverlayModule } from '@angular/cdk/overlay';

import { ContextMenuComponent } from './context-menu.component';
import { ContextMenuContentComponent } from './context-menu-content.component';
import { ContextMenuItemDirective } from './context-menu-item.directive';
import { ContextMenuService } from './context-menu.service';

@NgModule({
    imports: [
        CommonModule,
        OverlayModule
    ],
    declarations: [
        ContextMenuComponent,
        ContextMenuContentComponent,
        ContextMenuItemDirective
    ],
    exports: [
        ContextMenuComponent,
        ContextMenuItemDirective
    ],
    providers: [
        ContextMenuService
    ]
})
export class ContextMenuModule {
    static forRoot(): ModuleWithProviders<ContextMenuModule> {
        return {
            ngModule: ContextMenuModule,
            providers: [ContextMenuService]
        };
    }
}
