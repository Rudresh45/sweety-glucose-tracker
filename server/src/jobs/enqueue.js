import { readConfig } from "../config/env.js";
import { isCalendarDate, localDate } from "../utils/dates.js";
import {
  enqueueReminder,
  readReminderOptions,
  withReminderQueue,
} from "./queue.js";

const config = readConfig();
const options = readReminderOptions();
const today = localDate(config.timezone);
const date = process.argv[2] ?? today;
if (!isCalendarDate(date) || date > today) {
  console.error(
    "Choose a valid YYYY-MM-DD through today in the application timezone.",
  );
  process.exitCode = 1;
} else {
  try {
    await withReminderQueue(config, async (queue) => {
      const job = await enqueueReminder(queue, date, options);
      console.log(`Daily reminder queued for ${date} (${job.id}).`);
    });
  } catch {
    console.error("Could not queue the reminder. Check Redis connectivity.");
    process.exitCode = 1;
  }
}
