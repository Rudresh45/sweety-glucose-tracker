export const SLOT_LABELS = {
  1: "Morning (fasting)",
  2: "After breakfast",
  3: "After lunch",
  4: "After dinner",
};

export const readingMessages = {
  required: "Please enter a glucose value.",
  range: "Value must be a whole number between 40 and 600 mg/dl.",
  limit: "You can add only 4 readings per day.",
  future: "Date cannot be in the future.",
  duplicate: (slot) =>
    `You already have ${slot === 1 ? "a" : "an"} ${SLOT_LABELS[slot]} reading for this date.`,
};
