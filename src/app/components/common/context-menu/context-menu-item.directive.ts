import { Directive, ElementRef, TemplateRef, inject, input, output } from '@angular/core';

export interface ContextMenuItemExecuteEvent {
    event: Event;
    item: any;
}

@Directive({ selector: '[contextMenuItem]' })
export class ContextMenuItemDirective {
    template = inject<TemplateRef<any>>(TemplateRef);
    elementRef = inject(ElementRef);

    public readonly divider = input<any>(false);
    public readonly enabled = input<any>(true);
    public readonly passive = input<any>(false);
    public readonly visible = input<any>(true);
    public readonly execute = output<ContextMenuItemExecuteEvent>();

    public currentItem: any;
    public isActive = false;

    public get disabled(): boolean {
        return this.evaluate(this.passive()) || this.evaluate(this.divider()) || !this.evaluate(this.enabled());
    }

    public evaluate(value: any): boolean {
        return value instanceof Function ? value(this.currentItem) : value;
    }

    public setActiveStyles(): void {
        this.isActive = true;
    }

    public setInactiveStyles(): void {
        this.isActive = false;
    }

    public triggerExecute(item: any, $event: Event): void {
        if (!this.evaluate(this.enabled())) {
            return;
        }
        this.execute.emit({ event: $event, item });
    }
}
