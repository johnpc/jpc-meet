import { describe, it, expect, vi } from "vitest";
import { Amplify } from "aws-amplify";
import { configure } from "./configure";

vi.mock("aws-amplify", () => ({ Amplify: { configure: vi.fn() } }));

describe("configure", () => {
  it("configures Amplify exactly once no matter how often it is called", () => {
    configure();
    configure();
    configure();
    expect(Amplify.configure).toHaveBeenCalledTimes(1);
    expect(Amplify.configure).toHaveBeenCalledWith(expect.any(Object));
  });
});
