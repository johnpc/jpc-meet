import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ConnectionBanner } from "./ConnectionBanner";

describe("ConnectionBanner", () => {
  it("renders nothing while the connection is healthy", () => {
    const { container } = render(<ConnectionBanner reconnecting={false} />);
    expect(container.innerHTML).toBe("");
  });

  it("announces that the call is reconnecting", () => {
    render(<ConnectionBanner reconnecting />);
    const banner = screen.getByTestId("reconnecting-banner");
    expect(banner).toHaveAttribute("role", "status");
    expect(banner).toHaveTextContent("Reconnecting…");
    expect(banner.querySelector(".spinner")).toHaveAttribute("aria-hidden", "true");
  });
});
