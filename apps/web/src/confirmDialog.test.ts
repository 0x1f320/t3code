import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
  completeConfirmDialogClose,
  readConfirmDialogState,
  requestApprovalDialog,
  requestConfirmDialog,
  resetConfirmDialogForTests,
  respondToConfirmDialog,
  subscribeConfirmDialogHost,
} from "./confirmDialog";

const mountHost = () => subscribeConfirmDialogHost(() => {});

function requireConfirmation(confirmation: Promise<boolean> | undefined): Promise<boolean> {
  if (!confirmation) {
    throw new Error("Expected a registered confirmation host.");
  }
  return confirmation;
}

describe("confirm dialog coordinator", () => {
  beforeEach(() => {
    resetConfirmDialogForTests();
  });

  it("serializes concurrent confirmations", async () => {
    const unregister = mountHost();
    const first = requireConfirmation(
      requestConfirmDialog("Delete the project?", { initialFocus: "confirm" }),
    );
    const second = requireConfirmation(requestConfirmDialog("Delete the worktree too?"));

    respondToConfirmDialog(false);
    await expect(first).resolves.toBe(false);
    expect(readConfirmDialogState()).toEqual({
      status: "closing",
      message: "Delete the project?",
      variant: "default",
      initialFocus: "confirm",
    });

    completeConfirmDialogClose();
    expect(readConfirmDialogState()).toEqual({
      status: "confirming",
      message: "Delete the worktree too?",
      variant: "default",
    });

    respondToConfirmDialog(true);
    await expect(second).resolves.toBe(true);
    completeConfirmDialogClose();
    expect(readConfirmDialogState()).toEqual({ status: "idle" });
    unregister();
  });

  it("offers an always action only to approval requests", async () => {
    const unregister = mountHost();
    const approval = requestApprovalDialog("Allow datadog to run flags?", "Always allow");
    expect(readConfirmDialogState()).toMatchObject({
      status: "confirming",
      alwaysLabel: "Always allow",
    });

    respondToConfirmDialog("always");
    await expect(approval).resolves.toBe("always");
    completeConfirmDialogClose();

    const plain = requireConfirmation(requestConfirmDialog("Delete the thread?"));
    expect(readConfirmDialogState()).toMatchObject({ alwaysLabel: undefined });
    respondToConfirmDialog(true);
    await expect(plain).resolves.toBe(true);
    unregister();
  });
});
