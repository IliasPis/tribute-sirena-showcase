import { type Booking, checkBooking, type Problems } from "./form.ts";

export type Reply =
  | { readonly status: 201; readonly reference: string }
  | { readonly status: 400; readonly problems: Problems }
  | { readonly status: 409; readonly message: string }
  | { readonly status: 503; readonly message: string };

/**
 * Hands a booking over to the restaurant, for example as an email or into its reservation system.
 * The reference stays the same if the same request has to be handed over again.
 */
export type Deliver = (booking: Booking, reference: string) => Promise<void>;

export interface DeskOptions {
  readonly deliver: Deliver;
  /** The present time at the restaurant */
  readonly now: () => string;
  /** Milliseconds. A key that is older belongs to nobody who is still waiting. */
  readonly remember?: number;
  readonly clock?: () => number;
}

interface Known {
  readonly content: string;
  readonly reply: Promise<Reply>;
  readonly since: number;
}

const ONE_DAY = 24 * 60 * 60 * 1000;

/**
 * The server's half of "exactly once": requests with the same key get the same reply, and only the first
 * one reaches the restaurant.
 *
 * What is remembered is the promise of a reply, not the reply. A second request that arrives while the
 * first is still being delivered therefore waits for the same result.
 */
export class BookingDesk {
  readonly #options: Required<DeskOptions>;
  readonly #known = new Map<string, Known>();

  constructor(options: DeskOptions) {
    this.#options = { remember: ONE_DAY, clock: Date.now, ...options };
  }

  receive(key: string, input: unknown): Promise<Reply> {
    this.#forgetOld();
    const content = JSON.stringify(input);
    const known = this.#known.get(key);
    if (known) {
      return known.content === content
        ? known.reply
        : Promise.resolve({ status: 409, message: "This key belongs to another request." });
    }

    const checked = checkBooking(input, this.#options.now());
    if (!checked.ok) return Promise.resolve({ status: 400, problems: checked.problems });

    const reply = this.#deliver(key, checked.booking);
    this.#known.set(key, { content, reply, since: this.#options.clock() });
    return reply;
  }

  async #deliver(key: string, booking: Booking): Promise<Reply> {
    const reference = await referenceFor(key);
    try {
      await this.#options.deliver(booking, reference);
      return { status: 201, reference };
    } catch {
      // Nothing has reached the restaurant, so the guest has to be able to try again.
      this.#known.delete(key);
      return { status: 503, message: "The booking could not be sent. Please try again or call us." };
    }
  }

  /** A map keeps its order, so the oldest entries come first. */
  #forgetOld(): void {
    const limit = this.#options.clock() - this.#options.remember;
    for (const [key, { since }] of this.#known) {
      if (since > limit) break;
      this.#known.delete(key);
    }
  }
}

/** A short reference that can be read out on the phone, always the same for the same key */
async function referenceFor(key: string): Promise<string> {
  // Without 0, 1, I and O, which are easily confused
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  return Array.from(hash.slice(0, 6), (byte) => alphabet[byte % alphabet.length]).join("");
}
