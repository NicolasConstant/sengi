import { Directive, ElementRef, EventEmitter, Input, Output, TemplateRef } from '@angular/core';

export interface ContextMenuItemExecuteEvent {
    event: Event;
    item: any;
}

@Directive({
    standalone: false,
    selector: '[contextMenuItem]'
})
export class ContextMenuItemDirective {
    @Input() public divider: any = false;
    @Input() public enabled: any = true;
    @Input() public passive: any = false;
    @Input() public visible: any = true;
    @Output() public execute = new EventEmitter<ContextMenuItemExecuteEvent>();

    public currentItem: any;
    public isActive = false;

    constructor(public template: TemplateRef<any>, public elementRef: ElementRef) {
    }

    public get disabled(): boolean {
        return this.evaluate(this.passive) || this.evaluate(this.divider) || !this.evaluate(this.enabled);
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
        if (!this.evaluate(this.enabled)) {
            return;
        }
        this.execute.emit({ event: $event, item });
    }
}
