import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UpdateCatalogItemDialog } from './update-catalog-item-dialog';
import { Mocked } from 'vitest';
import { CatalogService } from '../../services/catalog-service';
import { CatalogItem } from '../../models/catalog-item';
import { of, Subject } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

describe('UpdateCatalogItemDialog', () => {
  let component: UpdateCatalogItemDialog;
  let fixture: ComponentFixture<UpdateCatalogItemDialog>;
  let catalogServiceStub: Mocked<Pick<CatalogService, 'updateCatalogItem'>>;

  beforeEach(async () => {
    const testItem: CatalogItem = {
      id: 'test-id',
      name: 'Test',
      description: 'Test Description',
      isActive: true,
      createdAtUtc: String(Date.now()),
    };
    catalogServiceStub = {
      updateCatalogItem: vi.fn<CatalogService['updateCatalogItem']>().mockReturnValue(of(null)),
    };

    await TestBed.configureTestingModule({
      imports: [UpdateCatalogItemDialog],
      providers: [{ provide: CatalogService, useValue: catalogServiceStub }],
    }).compileComponents();

    fixture = TestBed.createComponent(UpdateCatalogItemDialog);
    fixture.componentRef.setInput('catalogItem', testItem);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('prefills the form with the selected item', () => {
    expect(component.form.getRawValue()).toEqual({
      name: 'Test',
      description: 'Test Description',
      isActive: true,
    });
  });

  it('should require a non-whitespace name', () => {
    const nameControl = component.form.controls.name;

    nameControl.setValue('');
    expect(nameControl.invalid).toBe(true);

    nameControl.setValue('    ');
    expect(nameControl.invalid).toBe(true);

    nameControl.setValue('Cordless Drill');
    expect(nameControl.valid).toBe(true);
  });

  it('should require a name 200 characters or less', () => {
    const nameControl = component.form.controls.name;

    nameControl.setValue('t'.repeat(201));
    expect(nameControl.invalid).toBe(true);

    nameControl.setValue('t'.repeat(200));
    expect(nameControl.valid).toBe(true);
  });

  it('enforces catalog item field lengths', () => {
    const nameControl = component.form.controls.name;
    const descriptionControl = component.form.controls.description;

    nameControl.setValue('A'.repeat(201));
    expect(nameControl.hasError('maxlength')).toBe(true);

    nameControl.setValue('A');
    expect(nameControl.valid).toBe(true);

    descriptionControl.setValue('A'.repeat(2001));
    expect(descriptionControl.hasError('maxlength')).toBe(true);

    descriptionControl.setValue('A');
    expect(descriptionControl.valid).toBe(true);
  });

  it('should submit a valid form and handle isProcessing state', () => {
    const response$ = new Subject<null>();
    catalogServiceStub.updateCatalogItem.mockReturnValueOnce(response$);

    const form = component.form;
    const nameControl = form.controls.name;
    const descriptionControl = form.controls.description;
    const isActiveControl = form.controls.isActive;

    nameControl.setValue('Test');
    descriptionControl.setValue('Test Description');
    isActiveControl.setValue(false);

    expect(component.isProcessing()).toBeFalsy();
    expect(form.valid).toBe(true);

    component.submit();
    expect(component.isProcessing()).toBeTruthy();
    expect(catalogServiceStub.updateCatalogItem).toHaveBeenCalledWith('test-id', {
      name: 'Test',
      description: 'Test Description',
      isActive: false,
    });
    component.submit();
    expect(catalogServiceStub.updateCatalogItem).toHaveBeenCalledOnce();

    response$.next(null);
    response$.complete();
    expect(component.isProcessing()).toBeFalsy();
  });

  it('should set isProcessing to false in the case of an error and save error message', () => {
    catalogServiceStub.updateCatalogItem.mockClear();
    const response$ = new Subject<null>();
    catalogServiceStub.updateCatalogItem.mockReturnValueOnce(response$);
    component.form.setValue({
      name: 'Test',
      description: 'Test description.',
      isActive: true,
    });
    const errorMessage = 'Error updating catalog item.';

    expect(component.isProcessing()).toBeFalsy();
    expect(component.errorMessage()).toEqual('');

    component.submit();

    expect(component.isProcessing()).toBeTruthy();
    expect(catalogServiceStub.updateCatalogItem).toHaveBeenCalledOnce();

    response$.error(
      new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error.',
        error: {
          message: 'Unexpected server error.',
        },
      }),
    );

    expect(component.isProcessing()).toBeFalsy();
    expect(component.errorMessage()).toEqual(errorMessage);
  });

  it('closes and emits updated after a successful save', () => {
    const response$ = new Subject<null>();
    catalogServiceStub.updateCatalogItem.mockReturnValueOnce(response$);
    const updatedSpy = vi.spyOn(component.updated, 'emit');
    component.visible.set(true);
    component.submit();

    expect(component.visible()).toBe(true);
    expect(updatedSpy).not.toHaveBeenCalled();

    response$.next(null);
    response$.complete();

    expect(component.visible()).toBe(false);
    expect(updatedSpy).toHaveBeenCalledOnce();
  });

  it('keeps the edit open and preserves the form after a failed save', () => {
    catalogServiceStub.updateCatalogItem.mockClear();
    const response$ = new Subject<null>();
    catalogServiceStub.updateCatalogItem.mockReturnValueOnce(response$);
    const updatedSpy = vi.spyOn(component.updated, 'emit');

    const edit = {
      name: 'Test',
      description: 'Test description.',
      isActive: true,
    };
    component.visible.set(true);
    component.form.setValue(edit);

    component.submit();
    response$.error(
      new HttpErrorResponse({
        status: 500,
        statusText: 'Unhandled Server Error',
      }),
    );
    expect(updatedSpy).not.toHaveBeenCalled();
    expect(component.visible()).toBe(true);
    expect(component.form.getRawValue()).toEqual(edit);
  });

  it('should reset form on close', () => {
    component.form.setValue({
      name: 'Test',
      description: 'Test description',
      isActive: true,
    });

    const expectedFormValue = {
      name: '',
      description: null,
      isActive: true,
    };
    component.closeAndResetForm();
    expect(component.form.getRawValue()).toEqual(expectedFormValue);
  });

  it('should reset the error message on close', () => {
    component.errorMessage.set('Unhandled exception occured.');

    component.closeAndResetForm();

    expect(component.errorMessage()).toEqual('');
  });
});
