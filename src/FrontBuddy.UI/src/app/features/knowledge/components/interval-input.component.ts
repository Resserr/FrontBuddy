import { Component, input } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { InputMaskDirective } from 'primeng/inputmask';
import { InputText } from 'primeng/inputtext';

/** One `HH:mm` time box (the 72px `.tin` of KnowledgeHours.dc.html), masked `99:99`. */
@Component({
  selector: 'app-time-input',
  imports: [FormField, InputText, InputMaskDirective],
  template: `
    <input
      pInputText
      pInputMask="99:99"
      [autoClear]="false"
      inputmode="numeric"
      class="time fb-num"
      [id]="inputId()"
      [formField]="field()"
      [attr.aria-label]="label()"
      [attr.aria-invalid]="invalid()"
      [attr.aria-describedby]="describedBy()"
    />
  `,
  styles: `
    .time {
      width: 72px;
      height: 34px;
      padding: 0 8px;
      text-align: center;
      border-radius: 9px;
    }
  `,
})
export class TimeInputComponent {
  readonly field = input.required<FieldTree<string>>();
  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  readonly invalid = input(false);
  readonly describedBy = input<string | null>(null);
}
