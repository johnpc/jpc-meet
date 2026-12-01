import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Header } from "./Header";

describe("Header", () => {
  const originalLocation = window.location;

  afterEach(() => {
    Object.defineProperty(window, "location", { writable: true, value: originalLocation });
  });

  it("shows the app name and tagline by default", () => {
    render(<Header />);
    expect(screen.getByText("meet.jpc.io")).toBeInTheDocument();
    expect(screen.getByText("Zero-auth video conferencing")).toBeInTheDocument();
    expect(screen.getByRole("banner")).not.toHaveClass("app-header--compact");
  });

  it("drops the tagline and tightens up in compact mode", () => {
    render(<Header compact />);
    expect(screen.getByText("meet.jpc.io")).toBeInTheDocument();
    expect(screen.queryByText("Zero-auth video conferencing")).not.toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveClass("app-header--compact");
  });

  it("the brand is a labelled button that navigates home", () => {
    Object.defineProperty(window, "location", {
      writable: true,
      value: { ...originalLocation, href: "/some-meeting" },
    });
    render(<Header />);
    fireEvent.click(screen.getByRole("button", { name: "meet.jpc.io home" }));
    expect(window.location.href).toBe("/");
  });
});
