import { Component, OnDestroy, ChangeDetectionStrategy, inject, input, output, contentChildren } from '@angular/core';
import { Subscription } from 'rxjs';

import { ContextMenuItemDirective } from './context-menu-item.directive';
import { ContextMenuService, ContextMenuShowEvent } from './context-menu.service';

@Component({
    selector: 'app-context-menu',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: ' ',
})
export class ContextMenuComponent implements OnDestroy {
    private contextMenuService = inject(ContextMenuService);

    public readonly menuClass = input('');
    public readonly disabled = input(false);

    public readonly close = output<any>();
    public readonly open = output<any>();

    public readonly menuItems = contentChildren(ContextMenuItemDirective);

    private subscription = new Subscription();

    constructor() {
        const contextMenuService = this.contextMenuService;

        this.subscription.add(
            contextMenuService.show.subscribe((menuEvent) => {
                this.onMenuEvent(menuEvent);
            }),
        );
    }

    ngOnDestroy(): void {
        this.subscription.unsubscribe();
    }

    public onMenuEvent(menuEvent: ContextMenuShowEvent): void {
        if (this.disabled()) {
            return;
        }

        const { contextMenu, event, item } = menuEvent;
        if (contextMenu && contextMenu !== this) {
            return;
        }

        const visibleMenuItems = this.menuItems().filter((menuItem) => this.isMenuItemVisible(menuItem));
        this.contextMenuService.openContextMenu({
            contextMenu: this,
            event: event,
            item: item,
            menuItems: visibleMenuItems,
            menuClass: this.menuClass(),
        });

        this.open.emit(menuEvent);
    }

    public closeAll(): void {
        this.contextMenuService.closeAllContextMenus({ eventType: 'cancel' });
    }

    private isMenuItemVisible(menuItem: ContextMenuItemDirective): boolean {
        return menuItem.evaluate(menuItem.visible());
    }
}
