export const activityCategories = {
  bookings: "Bookings & payments", finance: "Finance", venue: "Venue & settings",
  calendar: "Calendar & Open Play", access: "Owner access & profile",
} as const;
export type ActivityCategory = keyof typeof activityCategories;
// One registry owns readable action names and filter categories, including retired history.
export const activityEvents: Record<string, { verb: string; category: ActivityCategory }> = Object.fromEntries(
  Object.entries({
    bookings: {
      checkout: "started checkout", "booking.submit": "submitted a booking", "proof.reserve": "reserved a payment proof upload",
      "payment.approve": "approved payment", "payment.reject": "rejected payment", "exception.review": "reviewed a payment exception",
      "walkin.hold": "held a walk-in booking", "walkin.create": "created a walk-in booking", "internal.create": "created an internal booking",
      "booking.cancel": "canceled a booking", "booking.refund": "recorded an external refund", "booking.archive": "archived a booking", "booking.delete": "permanently deleted a booking",
      booking_completed: "completed a booking", booking_no_show_changed: "changed attendance outcome",
      "extension.hold": "held an extension", "extension.confirm": "confirmed an extension", "extension.proof.submit": "submitted extension evidence",
      "extension.proof.late": "recorded late extension evidence", "extension.proof.approve": "approved extension payment", "extension.proof.reject": "rejected extension evidence",
    },
    finance: { "sale.create": "recorded a sale", "sale.correct": "corrected a sale", "sale.edit": "edited a sale", "sale.delete": "deleted a sale", "expense.create": "recorded an expense", "expense.correct": "corrected an expense", "expense.edit": "edited an expense", "expense.delete": "deleted an expense" },
    venue: { "court.create": "created a court", "court.details": "updated court details", "hours.update": "updated court hours", "settings.update": "updated venue settings and pricing", "timing.update": "updated booking timing", "contact.update": "updated venue contact details", "payment_method.save": "saved payment instructions" },
    calendar: { "calendar.block.create": "blocked court time", "calendar.block.release": "released blocked court time", "open_play.create": "created an Open Play", "open_play.update": "updated an Open Play", "open_play.edit": "edited an Open Play", "open_play.remove": "removed an Open Play", "open_play.moderate": "changed Open Play visibility" },
    access: { "staff.update": "updated Owner access", "owner.cutover": "promoted staff to Owner", "owner.bootstrap": "set up the first Owner", "admin_profile.update": "updated their profile" },
  } satisfies Record<ActivityCategory, Record<string, string>>).flatMap(([category, events]) => Object.entries(events).map(([action, verb]) => [action, { verb, category: category as ActivityCategory }])),
);
const uuidText = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/ig;
export function activityText(value: unknown, max = 150): string | null {
  if (typeof value !== "string" || !value.trim() || value.length > max || /[\u0000-\u001f\u007f]/.test(value)) return null;
  return value.replace(uuidText, "[identifier hidden]").trim();
}
export type ActivityFact = { label: string; value: string };
export type ActivityRow = {
  id: string; occurredAt: string; action: string; label: string; actorLabel: string;
  actorId: string | null; actorName: string; bookingId: string | null; summary: string;
  context: string | null; category: ActivityCategory | null; facts: ActivityFact[];
};
export function activityDay(value: string, now = new Date()): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" });
  const absolute = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
  const key = day.format(new Date(value));
  return `${key === day.format(now) ? "Today · " : key === day.format(new Date(now.getTime() - 86400000)) ? "Yesterday · " : ""}${absolute}`;
}
