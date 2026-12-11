import {
  Component,
  inject,
  input,
  model,
  OnChanges,
  output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideLoaderCircle, LucidePencil } from '@lucide/angular';
import { ButtonDirective } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { TextareaModule } from 'primeng/textarea';
import { CatalogService } from '../../services/catalog-service';
import { CatalogItem } from '../../models/catalog-item';
import { UpdateCatalogItemRequest } from '../../dto/update-catalog-item-request';
import { finalize } from 'rxjs';
import { ToggleSwitchModule } from 'primeng/toggleswitch';

@Component({
  imports: [
    ReactiveFormsModule,
    DialogModule,
    ButtonDirective,
    InputTextModule,
    TextareaModule,
    MessageModule,
    LucideLoaderCircle,
    LucidePencil,
    ToggleSwitchModule,
  ],
  selector: 'app-update-catalog-item-dialog',
  styleUrl: './update-catalog-item-dialog.scss',
  templateUrl: './update-catalog-item-dialog.html',
})
export class UpdateCatalogItemDialog implements OnChanges {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly catalogService = inject(CatalogService);
  private readonly untilDestroyed = takeUntilDestroyed<null>();
  public readonly visible = model(false);
  public readonly catalogItem = input.required<CatalogItem>();
  public readonly isProcessing = signal(false);
  public readonly errorMessage = signal('');
  public readonly updated = output();
  public readonly closed = output();

  public readonly form = this.fb.group({
    name: this.fb.control('', [
      Validators.required.bind(Validators),
      Validators.pattern(/\S/),
      Validators.maxLength(200),
    ]),
    description: this.fb.control<string | null>(null, Validators.maxLength(2000)),
    isActive: this.fb.control(true),
  });

  public ngOnChanges(changes: SimpleChanges<UpdateCatalogItemDialog>): void {
    if (changes.catalogItem) {
      const { name, description, isActive } = this.catalogItem();
      this.form.reset({ name, description, isActive });
    }
  }

  public submit(): void {
    if (this.form.invalid || this.isProcessing()) return;
    const { name, description, isActive } = this.form.getRawValue();
    const trimmedDescription = description?.trim() ?? '';
    const request: UpdateCatalogItemRequest = {
      name,
      description: trimmedDescription.length === 0 ? null : trimmedDescription,
      isActive,
    };

    this.isProcessing.set(true);
    this.errorMessage.set('');
    this.catalogService
      .updateCatalogItem(this.catalogItem().id, request)
      .pipe(
        this.untilDestroyed,
        finalize(() => {
          this.isProcessing.set(false);
        }),
      )
      .subscribe({
        next: () => {
          this.closeAndResetForm();
          this.updated.emit();
        },
        error: () => {
          this.errorMessage.set('Error updating catalog item.');
        },
      });
  }

  public closeAndResetForm(): void {
    this.visible.set(false);
    this.form.reset();
    this.errorMessage.set('');
  }
}
