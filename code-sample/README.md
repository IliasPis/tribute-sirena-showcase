# Code sample: three details of a restaurant website

TypeScript for three moments in which a website can disappoint a guest: **a 3D scene that slows down the page, a search that finds nothing because of an accent, and a booking that arrives twice or not at all.** The sample has 36 tests and no dependencies at runtime.

> [!NOTE]
> This code was written for this repository in December 2026. It is not part of the Tribute Sirena website and contains no code from it. The dishes and the bookings are invented.

## What it shows

| Topic | Code | Tests |
|---|---|---|
| A 3D scene or a still picture, depending on the visitor and the device | [`quality.ts`](src/scenes/quality.ts) | [`quality.test.ts`](test/quality.test.ts) |
| Loading, playing, pausing and removing a scene, for any order of events | [`director.ts`](src/scenes/director.ts), [`connect.ts`](src/scenes/connect.ts) | [`director.test.ts`](test/director.test.ts), [`connect.test.ts`](test/connect.test.ts) |
| A menu search for two languages that marks its matches | [`fold.ts`](src/menu/fold.ts), [`search.ts`](src/menu/search.ts) | [`menu.test.ts`](test/menu.test.ts) |
| One set of rules for the browser and the server | [`form.ts`](src/booking/form.ts) | [`form.test.ts`](test/form.test.ts) |
| A booking that reaches the restaurant exactly once | [`submission.ts`](src/booking/submission.ts), [`desk.ts`](src/booking/desk.ts) | [`booking.test.ts`](test/booking.test.ts) |

## How it works

### A scene that appears only when it helps

```mermaid
stateDiagram-v2
    [*] --> waiting
    waiting --> loading: comes near
    loading --> playing: loaded, visible
    loading --> paused: loaded, not visible yet
    loading --> waiting: moves away
    loading --> failed: cannot be loaded
    paused --> playing: visible
    playing --> paused: out of sight, or another tab
    paused --> waiting: moves away
    playing --> failed: graphics card lost
```

The page shows a still picture in every phase except `playing` and `paused`, so there is never an empty area.

Events arrive in any order. A visitor can scroll past a scene while it is still being loaded, and come back before the first attempt has finished. For this reason, no event has an action of its own. Each one updates what is known about the page, and [a single function](src/scenes/director.ts) then compares what is there with what should be there. A test goes through 200 random sequences of events and checks after every step that there is at most one scene, and at the end that none is left in memory.

### A booking that arrives exactly once

```mermaid
sequenceDiagram
    participant G as Guest
    participant B as Browser
    participant S as Server
    participant R as Restaurant
    G->>B: sends the form
    B->>S: booking, key 1
    S->>R: delivers the booking
    S--xB: the answer is lost
    B-->>G: "Please try again"
    G->>B: sends the form again
    B->>S: the same booking, key 1
    S-->>B: the reply from the first time
    B-->>G: "Booked"
```

After a broken connection, the browser cannot know whether the booking has arrived. It therefore repeats the request with the same key, and the server recognises it. A test sends 500 bookings over a connection that loses every third message, in both directions. Each booking arrives once, and each guest gets the right reference.

### A search that forgives

"ΜΟΥΣΑΚΑΣ", "μουσακας" and "μουσακάς" are the same word. For the comparison, the text loses its accents and capitals, but every letter remembers where it came from. The match is found in the simplified text and marked in the original one. Both languages are searched on every page, so "φέτα" also finds a dish on the English page.

## Decisions

- **Wishes before abilities.** Reduced motion and data saving lead to the picture, even on the strongest computer.
- **Unknown is not weak.** Some browsers reveal nothing about the device. They get the light version of the scene, not the picture.
- **A broken scene is not requested again.** The visitor keeps the picture. Otherwise every movement of the page would start the same download.
- **The server trusts nobody.** It checks every request with the rules that the browser uses for its hints, because it cannot know who has sent the request.
- **Limits.** The booking desk keeps its keys in memory, which is enough for one server process. Several processes need a common store. If a delivery fails after the restaurant has already received the booking, it can arrive twice, with the same reference.

## Run it

```bash
cd code-sample
npm ci
npm test
npm run demo
```

You need Node.js 24 or newer, which runs TypeScript directly. `npm run types` checks the types in the strictest settings, and `npm run check` checks the code style.

<details>
<summary>Output of the demo</summary>

```text
1. A scene or a picture?

   Laptop with a graphics card       full    The device is strong enough.
   Phone that reveals nothing        light   The browser does not describe the device.
   Older phone, 1 GB of memory       still   The device has little memory.
   Office computer without 3D        still   The processor would have to draw every frame.
   Visitor who prefers less motion   still   The visitor prefers less motion.

2. A visitor scrolls past a scene, and comes back

   comes near
     → loading
   scrolls on quickly
     → waiting
   comes back
     → loading
   scene 1 arrives
     → scene 1 is removed
   scene 2 arrives
     → playing
   opens another tab
     → paused

3. One search for two languages

   ΜΟΥΣΑΚΑΣ on the Greek page     [Μουσακάς] (Μελιτζάνα, κιμάς, μπεσαμέλ)
   feta on the English page       Baked [feta] (Honey, sesame) · Greek salad (Tomato, cucumber, [feta])
   φετα on the English page       Baked feta (Honey, sesame) · Greek salad (Tomato, cucumber, feta)
   bechamel on the English page   Moussaka (Aubergine, minced meat, [béchamel])

4. A booking on a bad connection

   click 1
     → the request is lost, the guest sees “please try again”
   click 2
     → the restaurant receives 52PDT7: Maria Example, 4 guests
     → the answer is lost, the guest sees “please try again”
   click 3
     → the guest sees “booked, 52PDT7”
```

</details>

## Licence

Copyright © 2026 Ilias Pisanos. The code is published so that it can be read and tried. See [LICENSE](LICENSE) for what that includes.
