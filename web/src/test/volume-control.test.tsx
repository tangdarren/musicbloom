import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { VolumeControl } from "../components/player/VolumeControl";

describe("VolumeControl", () => {
  it("mutes to zero and restores the previous level on unmute", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <VolumeControl level={0.6} onChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Mute volume" }));
    expect(onChange).toHaveBeenCalledWith(0);

    rerender(<VolumeControl level={0} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Unmute volume" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "Unmute volume" }));
    expect(onChange).toHaveBeenLastCalledWith(0.6);
  });

  it("remembers the latest audible slider level when unmuting", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <VolumeControl level={0.8} onChange={onChange} />,
    );

    fireEvent.change(screen.getByRole("slider", { name: "Volume" }), {
      target: { value: "0.35" },
    });
    expect(onChange).toHaveBeenCalledWith(0.35);

    rerender(<VolumeControl level={0.35} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Mute volume" }));
    expect(onChange).toHaveBeenLastCalledWith(0);

    rerender(<VolumeControl level={0} onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: "Unmute volume" }));
    expect(onChange).toHaveBeenLastCalledWith(0.35);
  });

  it("disables mute when the control is disabled", () => {
    render(<VolumeControl level={0.5} disabled onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Mute volume" })).toBeDisabled();
    expect(screen.getByRole("slider", { name: "Volume" })).toBeDisabled();
  });

  it("unmutes to the default level when no audible level was remembered", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<VolumeControl level={0} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Unmute volume" }));
    expect(onChange).toHaveBeenCalledWith(0.8);
  });
});
