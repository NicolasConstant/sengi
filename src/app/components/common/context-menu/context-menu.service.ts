import { Injectable, inject } from '@angular/core';
import { ElementRef } from '@angular/core';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Subject, Subscription } from 'rxjs';

import { ContextMenuComponent } from './context-menu.component';
import { ContextMenuContentComponent } from './context-menu-content.component';
import { ContextMenuItemDirective } from './context-menu-item.directive';

export interface ContextMenuShowEvent {
    anchorElement?: ElementRef;
    contextMenu?: ContextMenuComponent;
    event?: MouseEvent;
    item?: any;
}

export interface ContextMenuOpenContext extends ContextMenuShowEvent {
    menuItems: ContextMenuItemDirective[];
    menuClass: string;
}

@Injectable()
export class ContextMenuService {
    private overlay = inject(Overlay);

    public show = new Subject<ContextMenuShowEvent>();
    public close = new Subject<any>();

    private overlays: OverlayRef[] = [];
    private fakeElement = {
        getBoundingClientRect: (): any => ({
            bottom: 0,
            height: 0,
            left: 0,
            right: 0,
            top: 0,
            width: 0,
        }),
    };

    public openContextMenu(context: ContextMenuOpenContext): void {
        const { anchorElement, event } = context;

        const mouseEvent = event;
        this.fakeElement.getBoundingClientRect = (): any => ({
            bottom: mouseEvent ? mouseEvent.clientY : 0,
            height: 0,
            left: mouseEvent ? mouseEvent.clientX : 0,
            right: mouseEvent ? mouseEvent.clientX : 0,
            top: mouseEvent ? mouseEvent.clientY : 0,
            width: 0,
        });

        this.closeAllContextMenus({ eventType: 'cancel', event });

        const positionStrategy = this.overlay
            .position()
            .flexibleConnectedTo(anchorElement ? anchorElement : new ElementRef(this.fakeElement as any))
            .withFlexibleDimensions(false)
            .withPositions([
                { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
                { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
                { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top' },
                { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top' },
                { originX: 'end', originY: 'center', overlayX: 'start', overlayY: 'center' },
                { originX: 'start', originY: 'center', overlayX: 'end', overlayY: 'center' },
            ]);

        const overlayRef = this.overlay.create({
            positionStrategy,
            panelClass: 'ngx-contextmenu',
            scrollStrategy: this.overlay.scrollStrategies.close(),
        });
        this.overlays = [overlayRef];
        this.attachContextMenu(overlayRef, context);
    }

    private attachContextMenu(overlay: OverlayRef, context: ContextMenuOpenContext): void {
        const { event, item, menuItems, menuClass } = context;

        const portal = new ComponentPortal(ContextMenuContentComponent);
        const contextMenuContent = overlay.attach(portal);
        contextMenuContent.instance.event = event;
        contextMenuContent.instance.item = item;
        contextMenuContent.instance.menuItems = menuItems;
        contextMenuContent.instance.menuClass = menuClass;

        const subscriptions = new Subscription();
        subscriptions.add(
            contextMenuContent.instance.execute.subscribe((executeEvent: any) =>
                this.closeAllContextMenus(Object.assign({ eventType: 'execute' }, executeEvent)),
            ),
        );
        subscriptions.add(
            contextMenuContent.instance.closeAllMenus.subscribe((closeAllEvent: any) =>
                this.closeAllContextMenus(Object.assign({ eventType: 'cancel' }, closeAllEvent)),
            ),
        );

        contextMenuContent.onDestroy(() => {
            menuItems.forEach((menuItem) => (menuItem.isActive = false));
            subscriptions.unsubscribe();
        });
        contextMenuContent.changeDetectorRef.detectChanges();
    }

    public closeAllContextMenus(closeEvent: any): void {
        if (this.overlays) {
            this.close.next(closeEvent);
            this.overlays.forEach((overlay) => {
                overlay.detach();
                overlay.dispose();
            });
        }
        this.overlays = [];
    }
}
