import { useEffect, useState } from "react";
import { localDate } from "../utils/dates";

export function useToday(timezone) {
  const [today, setToday] = useState(() => localDate(timezone));
  useEffect(() => {
    const check = () => setToday(localDate(timezone));
    check();
    const timer = window.setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [timezone]);
  return today;
}
