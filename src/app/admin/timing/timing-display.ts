export const clockValue = (minutes: number) => Number.isFinite(minutes)
  ? `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
  : "";

export const clockLabel = (minutes: number) =>
  `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${minutes < 720 ? "AM" : "PM"}`;

export const durationLabel = (minutes: number) => minutes % 60 === 0
  ? `${minutes / 60} ${minutes === 60 ? "hour" : "hours"}`
  : `${minutes} minutes`;
