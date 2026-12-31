import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LandingPage } from "./LandingPage";

const scan = vi.hoisted(() => ({ canScan: false }));
vi.mock("../features/scan", () => ({
  canScanQr: () => scan.canScan,
  QrScannerModal: ({ onResult, onCancel }: { onResult: (pin: string) => void; onCancel: () => void }) => (
    <div role="dialog" aria-label="Scan a meeting QR code">
      <button onClick={() => onResult("tv-room-42")}>fake-scan</button>
      <button onClick={onCancel}>Cancel</button>
    </div>
  ),
}));

// Mock @aws-amplify/ui-react with minimal implementations
vi.mock("@aws-amplify/ui-react", () => ({
  Alert: ({ children }: { children: React.ReactNode }) => (
    <div role="alert">{children}</div>
  ),
  Button: ({
    children,
    onClick,
    isDisabled,
    isLoading,
    loadingText,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    isDisabled?: boolean;
    isLoading?: boolean;
    loadingText?: string;
  }) => (
    <button onClick={onClick} disabled={isDisabled}>
      {isLoading ? loadingText : children}
    </button>
  ),
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Divider: () => <hr />,
  Flex: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Heading: ({
    children,
  }: {
    children: React.ReactNode;
    level?: number;
    textAlign?: string;
  }) => <h2>{children}</h2>,
  Loader: () => <div>Loading...</div>,
  Text: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
  TextField: ({
    placeholder,
    value,
    onChange,
    onKeyDown,
    isDisabled,
  }: {
    placeholder?: string;
    value?: string;
    onChange?: (e: { target: { value: string } }) => void;
    onKeyDown?: (e: React.KeyboardEvent) => void;
    label?: string;
    labelHidden?: boolean;
    hasError?: boolean;
    errorMessage?: string;
    isDisabled?: boolean;
  }) => (
    <input
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      onKeyDown={onKeyDown}
      disabled={isDisabled}
    />
  ),
  View: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  useTheme: () => ({
    tokens: {
      space: { large: "1rem", medium: "0.5rem", small: "0.25rem" },
      fontSizes: { large: "1.25rem", small: "0.875rem" },
      colors: { font: { secondary: "#666" } },
    },
  }),
}));

describe("LandingPage", () => {
  const defaultProps = {
    onJoinMeeting: vi.fn().mockResolvedValue(undefined),
    onStartMeeting: vi.fn().mockResolvedValue(undefined),
    loadingAction: null as "start" | "join" | "auto" | null,
    error: "",
    attendeeName: "Test User",
    onAttendeeNameChange: vi.fn(),
  };

  it("renders start meeting button", () => {
    render(<LandingPage {...defaultProps} />);
    expect(screen.getByText("Start Meeting")).toBeInTheDocument();
  });

  it("renders join meeting button", () => {
    render(<LandingPage {...defaultProps} />);
    expect(screen.getByText("Join Meeting")).toBeInTheDocument();
  });

  it("calls onStartMeeting when start button clicked", () => {
    render(<LandingPage {...defaultProps} />);
    fireEvent.click(screen.getByText("Start Meeting"));
    expect(defaultProps.onStartMeeting).toHaveBeenCalled();
  });

  it("shows error when trying to join with empty pin", () => {
    render(<LandingPage {...defaultProps} />);
    fireEvent.click(screen.getByText("Join Meeting"));
    expect(defaultProps.onJoinMeeting).not.toHaveBeenCalled();
  });

  it("calls onJoinMeeting with pin value", () => {
    render(<LandingPage {...defaultProps} />);
    const input = screen.getByPlaceholderText("Enter meeting PIN");
    fireEvent.change(input, { target: { value: "test-pin" } });
    fireEvent.click(screen.getByText("Join Meeting"));
    expect(defaultProps.onJoinMeeting).toHaveBeenCalledWith("test-pin", "join");
  });

  it("displays error prop", () => {
    render(<LandingPage {...defaultProps} error="Something went wrong" />);
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
  });

  it("shows loading state for start button", () => {
    render(<LandingPage {...defaultProps} loadingAction="start" />);
    expect(screen.getByText("Starting...")).toBeInTheDocument();
  });

  it("shows loading state for join button", () => {
    render(<LandingPage {...defaultProps} loadingAction="join" />);
    expect(screen.getByText("Joining...")).toBeInTheDocument();
  });

  it("shows auto-join loader", () => {
    render(<LandingPage {...defaultProps} loadingAction="auto" />);
    expect(screen.getByText("Connecting to meeting...")).toBeInTheDocument();
  });

  it("joins on Enter key press", () => {
    render(<LandingPage {...defaultProps} />);
    const input = screen.getByPlaceholderText("Enter meeting PIN");
    fireEvent.change(input, { target: { value: "enter-pin" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(defaultProps.onJoinMeeting).toHaveBeenCalledWith(
      "enter-pin",
      "join",
    );
  });

  it("renders the name input", () => {
    render(<LandingPage {...defaultProps} />);
    const input = screen.getByPlaceholderText("Enter your name");
    expect(input).toBeInTheDocument();
    expect(input).toHaveValue("Test User");
  });

  it("calls onAttendeeNameChange when name input changes", () => {
    render(<LandingPage {...defaultProps} />);
    const input = screen.getByPlaceholderText("Enter your name");
    fireEvent.change(input, { target: { value: "New Name" } });
    expect(defaultProps.onAttendeeNameChange).toHaveBeenCalledWith("New Name");
  });

  it("prevents start meeting with empty name", () => {
    const props = {
      ...defaultProps,
      onStartMeeting: vi.fn().mockResolvedValue(undefined),
      attendeeName: "",
    };
    render(<LandingPage {...props} />);
    fireEvent.click(screen.getByText("Start Meeting"));
    expect(props.onStartMeeting).not.toHaveBeenCalled();
  });

  it("prevents join meeting with empty name", () => {
    const props = {
      ...defaultProps,
      onJoinMeeting: vi.fn().mockResolvedValue(undefined),
      attendeeName: "",
    };
    render(<LandingPage {...props} />);
    const input = screen.getByPlaceholderText("Enter meeting PIN");
    fireEvent.change(input, { target: { value: "test-pin" } });
    fireEvent.click(screen.getByText("Join Meeting"));
    expect(props.onJoinMeeting).not.toHaveBeenCalled();
  });

  it("ignores keys other than Enter in the PIN field", () => {
    const props = { ...defaultProps, onJoinMeeting: vi.fn().mockResolvedValue(undefined) };
    render(<LandingPage {...props} />);
    const input = screen.getByPlaceholderText("Enter meeting PIN");
    fireEvent.change(input, { target: { value: "test-pin" } });
    fireEvent.keyDown(input, { key: "a" });
    fireEvent.keyDown(input, { key: "Tab" });
    expect(props.onJoinMeeting).not.toHaveBeenCalled();
  });

  it("clears a validation error as soon as the PIN is edited", () => {
    render(<LandingPage {...defaultProps} />);
    fireEvent.click(screen.getByText("Join Meeting"));
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter a meeting PIN.");
    fireEvent.change(screen.getByPlaceholderText("Enter meeting PIN"), { target: { value: "x" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears a validation error as soon as the name is edited", () => {
    const props = { ...defaultProps, attendeeName: "", onAttendeeNameChange: vi.fn() };
    render(<LandingPage {...props} />);
    fireEvent.click(screen.getByText("Start Meeting"));
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter your name.");
    fireEvent.change(screen.getByPlaceholderText("Enter your name"), { target: { value: "A" } });
    expect(props.onAttendeeNameChange).toHaveBeenCalledWith("A");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  describe("scan QR code (mobile)", () => {
    it("is hidden on devices that cannot scan", () => {
      scan.canScan = false;
      render(<LandingPage {...defaultProps} />);
      expect(screen.queryByText("Scan QR code")).not.toBeInTheDocument();
    });

    it("opens the scanner and joins the scanned meeting", () => {
      scan.canScan = true;
      const onJoinMeeting = vi.fn().mockResolvedValue(undefined);
      render(<LandingPage {...defaultProps} onJoinMeeting={onJoinMeeting} />);
      fireEvent.click(screen.getByText("Scan QR code"));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      fireEvent.click(screen.getByText("fake-scan"));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(onJoinMeeting).toHaveBeenCalledWith("tv-room-42", "join");
      expect(screen.getByPlaceholderText("Enter meeting PIN")).toHaveValue("tv-room-42");
    });

    it("closes the scanner on cancel without joining", () => {
      scan.canScan = true;
      const onJoinMeeting = vi.fn().mockResolvedValue(undefined);
      render(<LandingPage {...defaultProps} onJoinMeeting={onJoinMeeting} />);
      fireEvent.click(screen.getByText("Scan QR code"));
      fireEvent.click(screen.getByText("Cancel"));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(onJoinMeeting).not.toHaveBeenCalled();
    });

    it("still requires a name after scanning", () => {
      scan.canScan = true;
      const onJoinMeeting = vi.fn().mockResolvedValue(undefined);
      render(<LandingPage {...defaultProps} attendeeName="" onJoinMeeting={onJoinMeeting} />);
      fireEvent.click(screen.getByText("Scan QR code"));
      fireEvent.click(screen.getByText("fake-scan"));
      expect(onJoinMeeting).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("Please enter your name.");
    });
  });
});
