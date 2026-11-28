import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReadingDialogs } from "../components/ReadingDialogs";
import { ReadingForm } from "../components/ReadingForm";
import { ToastProvider } from "../context/ToastProvider";
import { readingsApi } from "../services/api";
import { localDate } from "../utils/dates";

vi.mock("../services/api", async (original) => {
  const api = await original();
  return {
    ...api,
    readingsApi: {
      list: vi.fn(),
      create: vi.fn(),
      edit: vi.fn(),
      remove: vi.fn(),
    },
  };
});

const today = "2026-11-28";
const saved = { id: 42, date: today, slot: 1, glucose: 120 };
const rangeError = "Value must be a whole number between 40 and 600 mg/dl.";
const dateInput = () => screen.getByLabelText("Reading date");
const slotInput = () => screen.getByRole("combobox", { name: "Time slot" });
const glucoseInput = () =>
  screen.getByRole("textbox", { name: "Glucose value" });
const saveButton = () => screen.getByRole("button", { name: "Save reading" });

function apiFailure(code, message, status = 400, fields) {
  return { response: { status, data: { error: { code, message, fields } } } };
}

function setup(props = {}) {
  const callbacks = { onSave: vi.fn(), onDismiss: vi.fn() };
  const user = userEvent.setup();
  render(<ReadingForm today={today} initial={{}} {...callbacks} {...props} />);
  return { user, ...callbacks };
}

async function fillReading(user, glucose = "120") {
  await user.selectOptions(slotInput(), "1");
  if (glucose) await user.type(glucoseInput(), glucose);
}

async function submit(user) {
  await waitFor(() => expect(saveButton()).toBeEnabled());
  await user.click(saveButton());
}

beforeEach(() => {
  vi.resetAllMocks();
  readingsApi.list.mockResolvedValue([]);
  readingsApi.create.mockResolvedValue(saved);
  readingsApi.edit.mockResolvedValue(saved);
});

describe("Reading form", () => {
  it("shows labelled controls, all four slots and a working cancel button", async () => {
    const { user, onDismiss } = setup();
    expect(screen.getByRole("dialog", { name: "Add reading" })).toBeVisible();
    expect(dateInput()).toHaveValue(today);
    expect(dateInput()).toHaveAttribute("max", today);
    expect(glucoseInput()).toHaveValue("");
    expect(saveButton()).toBeVisible();
    expect(
      screen
        .getAllByRole("option")
        .slice(1)
        .map((option) => option.textContent),
    ).toEqual([
      "Morning (fasting)",
      "After breakfast",
      "After lunch",
      "After dinner",
    ]);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("reports missing date, slot, and glucose value together", async () => {
    const { user } = setup();
    fireEvent.change(dateInput(), { target: { value: "" } });
    await submit(user);
    expect(screen.getByText("Choose a valid date.")).toBeVisible();
    expect(screen.getByText("Choose a valid time slot.")).toBeVisible();
    expect(screen.getByText("Please enter a glucose value.")).toBeVisible();
    expect(readingsApi.create).toHaveBeenCalledTimes(0);
  });

  it.each(["65.5", "abc", "39", "601"])(
    "rejects glucose value %s",
    async (value) => {
      const { user } = setup();
      await fillReading(user, value);
      await submit(user);
      expect(screen.getByText(rangeError)).toBeVisible();
      expect(readingsApi.create).toHaveBeenCalledTimes(0);
    },
  );

  it.each([40, 120, 600])(
    "sends whole-number glucose value %s",
    async (value) => {
      const { user, onSave } = setup();
      await fillReading(user, String(value));
      await submit(user);
      expect(readingsApi.create).toHaveBeenCalledExactlyOnceWith({
        date: today,
        slot: 1,
        glucose: value,
      });
      expect(onSave).toHaveBeenCalledWith(saved, "Reading added.");
    },
  );

  it.each([
    ["2026-11-29", "Date cannot be in the future."],
    ["2026-02-30", "Choose a valid date."],
  ])("rejects invalid date %s", async (value, message) => {
    const { user } = setup();
    await fillReading(user);
    fireEvent.change(dateInput(), { target: { value } });
    await submit(user);
    expect(screen.getByText(message)).toBeVisible();
    expect(readingsApi.create).toHaveBeenCalledTimes(0);
  });

  it("accepts a past calendar date and uses it in the request", async () => {
    const { user } = setup();
    fireEvent.change(dateInput(), { target: { value: "2024-02-29" } });
    await fillReading(user);
    await submit(user);
    expect(readingsApi.create).toHaveBeenCalledWith({
      date: "2024-02-29",
      slot: 1,
      glucose: 120,
    });
  });

  it("uses the application-local day across a UTC date boundary", async () => {
    vi.setSystemTime(new Date("2026-11-27T19:00:00Z"));
    const { user } = setup({ today: localDate("Asia/Kolkata") });
    expect(dateInput()).toHaveValue("2026-11-28");
    await fillReading(user);
    await submit(user);
    expect(readingsApi.create).toHaveBeenCalledWith({
      date: "2026-11-28",
      slot: 1,
      glucose: 120,
    });
  });

  it("marks recorded slots and allows selection of an available slot", async () => {
    readingsApi.list.mockResolvedValue([{ ...saved, slot: 2 }]);
    const { user } = setup();
    expect(
      await screen.findByRole("option", { name: "After breakfast (recorded)" }),
    ).toBeDisabled();
    await user.selectOptions(slotInput(), "4");
    await user.type(glucoseInput(), "130");
    await submit(user);
    expect(readingsApi.create).toHaveBeenCalledWith({
      date: today,
      slot: 4,
      glucose: 130,
    });
  });

  it("disables saving when all four slots have a reading", async () => {
    readingsApi.list.mockResolvedValue(
      [1, 2, 3, 4].map((slot) => ({ ...saved, slot })),
    );
    setup();
    expect(
      await screen.findByText("You can add only 4 readings per day."),
    ).toBeVisible();
    expect(saveButton()).toBeDisabled();
  });

  it("shows the loading state and submits once until the request resolves", async () => {
    let complete;
    readingsApi.create.mockReturnValue(
      new Promise((resolve) => {
        complete = resolve;
      }),
    );
    const { user, onSave } = setup();
    await fillReading(user);
    await submit(user);
    const saving = screen.getByRole("button", { name: "Saving…" });
    expect(saving).toBeDisabled();
    await user.click(saving);
    expect(readingsApi.create).toHaveBeenCalledOnce();
    complete(saved);
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
  });

  it("closes the dialog, refreshes readings, and announces a successful save", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    function Harness() {
      const [dialog, setDialog] = useState({ kind: "add", reading: {} });
      return (
        <ToastProvider>
          <ReadingDialogs
            dialog={dialog}
            close={() => setDialog(null)}
            onChange={onChange}
            today={today}
          />
        </ToastProvider>
      );
    }
    render(<Harness />);
    await fillReading(user);
    await submit(user);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(saved);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Reading added.");
  });

  it("prefills the reading, leaves its slot available, and saves updated values", async () => {
    readingsApi.list.mockResolvedValue([saved]);
    const { user, onSave } = setup({ initial: saved });
    expect(screen.getByRole("dialog", { name: "Edit reading" })).toBeVisible();
    expect(dateInput()).toHaveValue(today);
    expect(slotInput()).toHaveValue("1");
    expect(glucoseInput()).toHaveValue("120");
    expect(
      screen.getByRole("option", { name: "Morning (fasting)" }),
    ).toBeEnabled();
    await user.clear(glucoseInput());
    await user.type(glucoseInput(), "145");
    await submit(user);
    expect(readingsApi.edit).toHaveBeenCalledExactlyOnceWith(42, {
      date: today,
      slot: 1,
      glucose: 145,
    });
    expect(onSave).toHaveBeenCalledWith(saved, "Reading updated.");
  });

  it("shows conflicts after an edit and keeps the unsaved values available for retry", async () => {
    const message = "You already have an after dinner reading for this date.";
    readingsApi.edit.mockRejectedValue(apiFailure("SLOT_TAKEN", message, 409));
    const { user, onSave } = setup({ initial: saved });
    await user.selectOptions(slotInput(), "4");
    await user.clear(glucoseInput());
    await user.type(glucoseInput(), "155");
    await submit(user);
    expect(await screen.findByText(message)).toBeVisible();
    expect(slotInput()).toHaveValue("4");
    expect(glucoseInput()).toHaveValue("155");
    expect(saved.glucose).toBe(120);
    expect(onSave).toHaveBeenCalledTimes(0);
  });

  it.each([
    [
      apiFailure("SLOT_TAKEN", "This time slot already has a reading.", 409),
      "This time slot already has a reading.",
    ],
    [
      apiFailure("DAILY_LIMIT", "You can add only 4 readings per day.", 409),
      "You can add only 4 readings per day.",
    ],
    [
      apiFailure("INVALID_INPUT", "Invalid input", 400, {
        glucose: "Check this glucose value.",
      }),
      "Check this glucose value.",
    ],
    [
      new Error("Network Error"),
      "Couldn’t connect to Sweety. Please try again.",
    ],
    [
      apiFailure("AUTH_REQUIRED", "Please sign in to continue.", 401),
      "Please sign in to continue.",
    ],
    [
      apiFailure(
        "INTERNAL_ERROR",
        "Something went wrong. Please try again.",
        500,
      ),
      "Something went wrong. Please try again.",
    ],
  ])(
    "shows API failures without closing the form (%#)",
    async (error, message) => {
      readingsApi.create.mockRejectedValue(error);
      const { user, onSave } = setup();
      await fillReading(user);
      await submit(user);
      expect(await screen.findByText(message)).toBeVisible();
      expect(saveButton()).toBeEnabled();
      expect(onSave).toHaveBeenCalledTimes(0);
    },
  );
});
