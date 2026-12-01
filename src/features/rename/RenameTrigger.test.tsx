import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { RenameProvider, useRename } from "./RenameContext";
import { RenameTrigger } from "./RenameTrigger";

function renderTrigger(onRename = vi.fn()): ReturnType<typeof vi.fn> {
  render(
    <RenameProvider name="Alice" onRename={onRename}>
      <div data-testid="outer" onClick={() => onRename("outer-clicked")} onDoubleClick={() => onRename("outer-dbl")}>
        <RenameTrigger className="x">
          <span>Alice</span>
        </RenameTrigger>
      </div>
    </RenameProvider>,
  );
  return onRename;
}

describe("RenameTrigger", () => {
  it("opens the rename dialog pre-filled with the current name and saves through the context", () => {
    const onRename = renderTrigger();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Change your name" }));
    const input = screen.getByLabelText("Display Name") as HTMLInputElement;
    expect(input.value).toBe("Alice");
    fireEvent.change(input, { target: { value: "Alicia" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onRename).toHaveBeenCalledWith("Alicia");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("cancel closes without renaming", () => {
    const onRename = renderTrigger();
    fireEvent.click(screen.getByTestId("rename-trigger"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not let clicks or double-clicks leak to the tile underneath", () => {
    const onRename = renderTrigger();
    fireEvent.click(screen.getByTestId("rename-trigger"));
    fireEvent.doubleClick(screen.getByTestId("rename-trigger"));
    fireEvent.keyDown(screen.getByTestId("rename-trigger"), { key: "Enter" });
    expect(onRename).not.toHaveBeenCalledWith("outer-clicked");
    expect(onRename).not.toHaveBeenCalledWith("outer-dbl");
  });

  it("useRename throws outside the provider", () => {
    const Probe = (): null => {
      useRename();
      return null;
    };
    expect(() => render(<Probe />)).toThrow(/RenameProvider/);
  });
});
