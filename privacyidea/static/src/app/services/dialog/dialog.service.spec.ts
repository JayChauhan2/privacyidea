/**
 * (c) NetKnights GmbH 2026,  https://netknights.it
 *
 * This code is free software; you can redistribute it and/or
 * modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
 * as published by the Free Software Foundation; either
 * version 3 of the License, or any later version.
 *
 * This code is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU AFFERO GENERAL PUBLIC LICENSE for more details.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 **/
import { Component, inject, provideZonelessChangeDetection } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { MATERIAL_ANIMATIONS } from "@angular/material/core";
import { MatDialog, MatDialogConfig, MatDialogRef } from "@angular/material/dialog";
import { MatMenuModule } from "@angular/material/menu";
import { AbstractDialogComponent } from "@components/shared/dialog/abstract-dialog/abstract-dialog.component";
import { SimpleConfirmationDialogComponent } from "@components/shared/dialog/confirmation-dialog/confirmation-dialog.component";
import { of, Subject } from "rxjs";
import { DialogService } from "./dialog.service";

@Component({ template: "" })
class TestDialogComponent extends AbstractDialogComponent {}

const matDialogMock: Partial<MatDialog> & {
  openDialogs: MatDialogRef<AbstractDialogComponent>[];
  open: jest.Mock;
  closeAll: jest.Mock;
} = {
  openDialogs: [],
  open: jest.fn(),
  closeAll: jest.fn()
};

describe("DialogService", () => {
  let service: DialogService;
  let matDialog: MatDialog;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: MatDialog, useValue: matDialogMock }]
    });
    service = TestBed.inject(DialogService);
    matDialog = TestBed.inject(MatDialog);
    // Reset mocks before each test
    matDialogMock.open.mockClear();
    matDialogMock.closeAll.mockClear();
    matDialogMock.openDialogs = [];
    service.openDialogs.clear();
  });

  it("should be created", () => {
    expect(service).toBeTruthy();
  });

  describe("openDialog", () => {
    it("should open a dialog and add it to the openDialogs set", () => {
      const afterClosed$ = new Subject<void>();
      const mockDialogRef = {
        afterClosed: () => afterClosed$.asObservable()
      } as MatDialogRef<AbstractDialogComponent>;
      matDialogMock.open.mockReturnValue(mockDialogRef);

      const dialogRef = service.openDialog({ component: TestDialogComponent });

      expect(matDialog.open).toHaveBeenCalledWith(
        TestDialogComponent,
        expect.objectContaining({
          disableClose: false,
          hasBackdrop: true,
          data: undefined
        })
      );
      expect(dialogRef).toBe(mockDialogRef);
      expect(service.openDialogs.has(mockDialogRef)).toBe(true);
    });

    it("should remove the dialog from the set after it is closed", () => {
      const afterClosed$ = new Subject<void>();
      const mockDialogRef = {
        afterClosed: () => afterClosed$.asObservable()
      } as MatDialogRef<AbstractDialogComponent>;
      matDialogMock.open.mockReturnValue(mockDialogRef);

      service.openDialog({ component: TestDialogComponent });
      expect(service.openDialogs.has(mockDialogRef)).toBe(true);

      afterClosed$.next();
      afterClosed$.complete();

      expect(service.openDialogs.has(mockDialogRef)).toBe(false);
    });

    describe("focus after closing", () => {
      let added: HTMLElement[];

      // A menu as Material renders it: the open menu's trigger points to its panel with aria-controls.
      function addMenu(panelId: string, triggerParent: HTMLElement = document.body) {
        const trigger = document.createElement("button");
        trigger.setAttribute("aria-controls", panelId);
        triggerParent.appendChild(trigger);
        const panel = document.createElement("div");
        panel.className = "mat-mdc-menu-panel";
        panel.id = panelId;
        const entry = document.createElement("button");
        panel.appendChild(entry);
        document.body.appendChild(panel);
        added.push(trigger, panel);
        return { trigger, panel, entry };
      }

      function openedConfig(configOverride?: Partial<MatDialogConfig>): MatDialogConfig {
        matDialogMock.open.mockReturnValue({
          afterClosed: () => new Subject<void>().asObservable()
        } as MatDialogRef<AbstractDialogComponent>);
        service.openDialog({ component: TestDialogComponent, configOverride });
        return matDialogMock.open.mock.calls[0][1];
      }

      beforeEach(() => {
        added = [];
      });

      afterEach(() => {
        added.forEach((element) => element.remove());
      });

      it("returns focus to the menu's trigger when opened from a menu entry", () => {
        const { trigger, entry } = addMenu("menu-panel-a");
        entry.focus();
        expect(openedConfig().restoreFocus).toBe(trigger);
      });

      it("returns focus to the trigger when the menu panel itself has focus", () => {
        const { trigger, panel } = addMenu("menu-panel-a");
        panel.tabIndex = -1;
        panel.focus();
        expect(openedConfig().restoreFocus).toBe(trigger);
      });

      it("returns focus to the outermost trigger when opened from a submenu entry", () => {
        const outer = addMenu("menu-panel-a");
        const inner = addMenu("menu-panel-b", outer.panel);
        inner.entry.focus();
        expect(openedConfig().restoreFocus).toBe(outer.trigger);
      });

      it("leaves the default focus restoration when opened outside a menu", () => {
        const button = document.createElement("button");
        document.body.appendChild(button);
        added.push(button);
        button.focus();
        expect(openedConfig()).not.toHaveProperty("restoreFocus");
      });

      it("lets the config override decide where focus goes", () => {
        const { entry } = addMenu("menu-panel-a");
        entry.focus();
        expect(openedConfig({ restoreFocus: false }).restoreFocus).toBe(false);
      });
    });

    it("should override default config", () => {
      const afterClosed$ = new Subject<void>();
      const mockDialogRef = {
        afterClosed: () => afterClosed$.asObservable()
      } as MatDialogRef<AbstractDialogComponent>;
      matDialogMock.open.mockReturnValue(mockDialogRef);

      service.openDialog({
        component: TestDialogComponent,
        data: { test: "data" },
        configOverride: { disableClose: true }
      });

      expect(matDialog.open).toHaveBeenCalledWith(
        TestDialogComponent,
        expect.objectContaining({
          disableClose: true,
          hasBackdrop: true,
          data: { test: "data" }
        })
      );
    });
  });

  describe("closeDialog", () => {
    it("should close the dialog if it is open", () => {
      const mockDialogRef = {
        close: jest.fn()
      } as unknown as MatDialogRef<AbstractDialogComponent>;
      service.openDialogs.add(mockDialogRef);

      const result = service.closeDialog(mockDialogRef, "test");

      expect(mockDialogRef.close).toHaveBeenCalledWith("test");
      expect(result).toBe(true);
    });

    it("should not close the dialog if it is not open", () => {
      const mockDialogRef = {
        close: jest.fn()
      } as unknown as MatDialogRef<AbstractDialogComponent>;

      const result = service.closeDialog(mockDialogRef);

      expect(mockDialogRef.close).not.toHaveBeenCalled();
      expect(result).toBe(false);
    });
  });

  describe("closeLatestDialog", () => {
    it("should close the most recently opened dialog", () => {
      const firstDialogRef = { close: jest.fn() } as unknown as MatDialogRef<AbstractDialogComponent>;
      const secondDialogRef = { close: jest.fn() } as unknown as MatDialogRef<AbstractDialogComponent>;
      service.openDialogs.add(firstDialogRef);
      service.openDialogs.add(secondDialogRef);

      service.closeLatestDialog();

      expect(firstDialogRef.close).not.toHaveBeenCalled();
      expect(secondDialogRef.close).toHaveBeenCalled();
    });

    it("should do nothing if no dialogs are open", () => {
      // No spy needed, just ensuring no error is thrown
      service.closeLatestDialog();
      expect(true).toBe(true); // To avoid empty test
    });
  });

  describe("closeAllDialogs", () => {
    it("should call MatDialog.closeAll and clear the openDialogs set", () => {
      service.openDialogs.add({} as MatDialogRef<AbstractDialogComponent>);
      expect(service.openDialogs.size).toBe(1);

      service.closeAllDialogs();

      expect(matDialog.closeAll).toHaveBeenCalled();
      expect(service.openDialogs.size).toBe(0);
    });
  });

  describe("isDialogOpen", () => {
    it("should return true if the dialog is in the openDialogs set", () => {
      const mockDialogRef = {} as MatDialogRef<AbstractDialogComponent>;
      service.openDialogs.add(mockDialogRef);
      expect(service.isDialogOpen(mockDialogRef)).toBe(true);
    });

    it("should return false if the dialog is not in the openDialogs set", () => {
      const mockDialogRef = {} as MatDialogRef<AbstractDialogComponent>;
      expect(service.isDialogOpen(mockDialogRef)).toBe(false);
    });
  });

  describe("isAnyDialogOpen", () => {
    it("should return true if MatDialog.openDialogs has open dialogs", () => {
      matDialogMock.openDialogs = [{} as MatDialogRef<AbstractDialogComponent>];
      expect(service.isAnyDialogOpen()).toBe(true);
    });

    it("should return false if MatDialog.openDialogs is empty", () => {
      matDialogMock.openDialogs = [];
      expect(service.isAnyDialogOpen()).toBe(false);
    });
  });

  describe("confirmDelete", () => {
    const args = { title: "Delete Things", items: ["a", "b"], itemType: "thing" };

    function mockClosedWith(result: unknown) {
      matDialogMock.open.mockReturnValue({ afterClosed: () => of(result) } as MatDialogRef<AbstractDialogComponent>);
    }

    it("opens a destructive confirmation dialog for the given items", async () => {
      mockClosedWith(true);
      await service.confirmDelete(args);
      expect(matDialog.open).toHaveBeenCalledWith(
        SimpleConfirmationDialogComponent,
        expect.objectContaining({
          data: {
            ...args,
            confirmAction: { type: "destruct", label: "Delete", value: true }
          }
        })
      );
    });

    it.each([
      [true, true],
      [false, false],
      [undefined, false],
      ["true", false]
    ])("resolves a dialog result of %p to %p", async (result, expected) => {
      mockClosedWith(result);
      await expect(service.confirmDelete(args)).resolves.toBe(expected);
    });
  });
});

@Component({
  imports: [MatMenuModule],
  template: `
    <button
      type="button"
      class="menu-trigger"
      [matMenuTriggerFor]="menu">
      Actions
    </button>
    <mat-menu #menu="matMenu">
      <button
        mat-menu-item
        type="button"
        (click)="openDialog()">
        Delete
      </button>
    </mat-menu>
  `
})
class MenuHostComponent {
  private readonly dialogService = inject(DialogService);
  dialogRef?: MatDialogRef<AbstractDialogComponent>;

  openDialog(): void {
    this.dialogRef = this.dialogService.openDialog({ component: TestDialogComponent });
  }
}

describe("DialogService with a dialog opened from a menu entry", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MenuHostComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }
      ]
    });
  });

  it("returns focus to the menu's trigger when the dialog closes", async () => {
    const fixture = TestBed.createComponent(MenuHostComponent);
    await fixture.whenStable();
    const trigger = fixture.nativeElement.querySelector(".menu-trigger") as HTMLButtonElement;

    trigger.focus();
    trigger.click();
    await fixture.whenStable();
    const entry = document.querySelector(".mat-mdc-menu-panel [mat-menu-item]") as HTMLButtonElement;
    expect(document.activeElement).toBe(entry);

    entry.click();
    await fixture.whenStable();
    expect(document.querySelector(".mat-mdc-menu-panel")).toBeNull();
    expect(document.activeElement?.closest("mat-dialog-container")).not.toBeNull();

    fixture.componentInstance.dialogRef!.close();
    await fixture.whenStable();
    expect(document.activeElement).toBe(trigger);
  });
});
