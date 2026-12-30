/** A request for a table that has passed all checks */
export interface Booking {
  readonly name: string;
  readonly phone: string;
  readonly guests: number;
  /** Local time of the restaurant, such as "2027-01-15T20:30" */
  readonly time: string;
}

export type Field = keyof Booking;
export type Problems = Readonly<Partial<Record<Field, string>>>;
export type Checked =
  { readonly ok: true; readonly booking: Booking } | { readonly ok: false; readonly problems: Problems };

export interface Rules {
  readonly opens: string;
  readonly lastBooking: string;
  readonly mostGuests: number;
}

export const RULES: Rules = { opens: "12:00", lastBooking: "22:30", mostGuests: 12 };

/**
 * Checks a request. The browser uses this function to help the guest, and the server uses the same
 * function because it cannot know whether the request comes from the browser at all.
 *
 * @param now The present time at the restaurant, in the same form as the time of a booking
 */
export function checkBooking(input: unknown, now: string, rules: Rules = RULES): Checked {
  const values: Readonly<Record<string, unknown>> =
    typeof input === "object" && input !== null ? { ...input } : {};
  const problems: Partial<Record<Field, string>> = {};

  const name = typeof values.name === "string" ? values.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 80) problems.name = "Please enter a name.";

  const phone = typeof values.phone === "string" ? values.phone.replace(/[\s().-]/g, "") : "";
  if (!/^\+?\d{10,15}$/.test(phone)) problems.phone = "Please enter a phone number with at least 10 digits.";

  const guests = typeof values.guests === "number" ? values.guests : Number.NaN;
  if (!Number.isInteger(guests) || guests < 1 || guests > rules.mostGuests) {
    problems.guests = `Online bookings are possible for 1 to ${rules.mostGuests} guests.`;
  }

  const time = typeof values.time === "string" ? values.time : "";
  const clock = time.slice(11);
  if (!isRealTime(time)) problems.time = "Please choose a day and a time.";
  else if (time <= now) problems.time = "This time has already passed.";
  else if (clock < rules.opens || clock > rules.lastBooking) {
    problems.time = `Tables are available from ${rules.opens} to ${rules.lastBooking}.`;
  }

  return Object.keys(problems).length > 0
    ? { ok: false, problems }
    : { ok: true, booking: { name, phone, guests, time } };
}

/** "2027-02-30T20:00" has the right form, but there is no such day. */
function isRealTime(time: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)) return false;
  const date = new Date(`${time}Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(time);
}

/** The present time at the restaurant, no matter where the guest or the server is */
export function timeAt(timeZone: string, moment: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(moment);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}
