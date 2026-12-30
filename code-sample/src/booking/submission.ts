export type Send<Content, Answer> = (content: Content, key: string) => Promise<Answer>;

/**
 * The browser's half of "exactly once": it recognises that two attempts are the same request.
 *
 * A second click while the first one is on its way does not send anything. After a broken connection, the
 * browser cannot know whether the request has arrived. It therefore repeats it with the same key and
 * leaves the decision to the server.
 */
export class Submission<Content, Answer> {
  readonly #send: Send<Content, Answer>;
  readonly #newKey: () => string;
  #attempt: { readonly content: string; readonly key: string; answer?: Promise<Answer> } | undefined;

  constructor(send: Send<Content, Answer>, newKey: () => string = () => crypto.randomUUID()) {
    this.#send = send;
    this.#newKey = newKey;
  }

  submit(content: Content): Promise<Answer> {
    const written = JSON.stringify(content);
    if (this.#attempt?.content !== written) this.#attempt = { content: written, key: this.#newKey() };

    const attempt = this.#attempt;
    attempt.answer ??= this.#send(content, attempt.key).catch((error: unknown) => {
      // The key stays, so that the next click repeats this request instead of making a new one.
      delete attempt.answer;
      throw error;
    });
    return attempt.answer;
  }
}
