import { BookingDesk } from "../src/booking/desk.ts";
import { Submission } from "../src/booking/submission.ts";
import { type Dish, type Language, MenuSearch, pieces } from "../src/menu/search.ts";
import { type LoadOptions, type Scene, SceneDirector } from "../src/scenes/director.ts";
import { chooseQuality, type Signals } from "../src/scenes/quality.ts";

const print = (...columns: string[]) => console.log(`   ${columns.join("").trimEnd()}`);

function scenesForDevices(): void {
  console.log("1. A scene or a picture?\n");
  const base: Signals = { reducedMotion: false, saveData: false, webgl: "hardware" };
  const devices: Record<string, Signals> = {
    "Laptop with a graphics card": { ...base, memory: 16, cores: 10 },
    "Phone that reveals nothing": base,
    "Older phone, 1 GB of memory": { ...base, memory: 1, cores: 4 },
    "Office computer without 3D": { ...base, webgl: "software", memory: 8, cores: 8 },
    "Visitor who prefers less motion": { ...base, reducedMotion: true, memory: 16, cores: 10 },
  };
  for (const [device, signals] of Object.entries(devices)) {
    const { quality, reason } = chooseQuality(signals);
    print(device.padEnd(34), quality.padEnd(8), reason);
  }
}

async function oneScene(): Promise<void> {
  console.log("\n2. A visitor scrolls past a scene, and comes back\n");
  const requests: (LoadOptions & PromiseWithResolvers<Scene>)[] = [];
  const director = new SceneDirector(
    (options) => {
      const request = { ...options, ...Promise.withResolvers<Scene>() };
      requests.push(request);
      return request.promise;
    },
    (phase) => print("  → ", phase),
  );
  const arrive = async (number: number) => {
    print(`scene ${number} arrives`);
    requests[number - 1]?.resolve({
      play: () => {},
      pause: () => {},
      dispose: () => print("  → ", `scene ${number} is removed`),
    });
    await new Promise((resolve) => setImmediate(resolve));
  };
  const visitor = (action: string, change: Parameters<SceneDirector["update"]>[0]) => {
    print(action);
    director.update(change);
  };

  visitor("comes near", { near: true });
  visitor("scrolls on quickly", { near: false });
  visitor("comes back", { near: true, visible: true });
  await arrive(1);
  await arrive(2);
  visitor("opens another tab", { awake: false });
}

function menu(): void {
  console.log("\n3. One search for two languages\n");
  const dish = (name: [string, string], description: [string, string]): Dish => ({
    name: { el: name[0], en: name[1] },
    description: { el: description[0], en: description[1] },
  });
  const search = new MenuSearch([
    dish(["Χωριάτικη σαλάτα", "Greek salad"], ["Ντομάτα, αγγούρι, φέτα", "Tomato, cucumber, feta"]),
    dish(["Μουσακάς", "Moussaka"], ["Μελιτζάνα, κιμάς, μπεσαμέλ", "Aubergine, minced meat, béchamel"]),
    dish(["Φέτα στον φούρνο", "Baked feta"], ["Μέλι, σουσάμι", "Honey, sesame"]),
  ]);
  const queries: [string, Language][] = [
    ["ΜΟΥΣΑΚΑΣ", "el"],
    ["feta", "en"],
    ["φετα", "en"],
    ["bechamel", "en"],
  ];
  for (const [query, language] of queries) {
    const results = search.find(query, language).map(({ dish, marks }) => {
      const show = (field: "name" | "description") =>
        pieces(dish[field][language], marks[field])
          .map(({ text, marked }) => (marked ? `[${text}]` : text))
          .join("");
      return `${show("name")} (${show("description")})`;
    });
    print(`${query} on the ${language === "el" ? "Greek" : "English"} page`.padEnd(31), results.join(" · "));
  }
}

async function booking(): Promise<void> {
  console.log("\n4. A booking on a bad connection\n");
  const desk = new BookingDesk({
    now: () => "2027-01-15T18:05",
    deliver: async (booking, reference) =>
      print("  → ", `the restaurant receives ${reference}: ${booking.name}, ${booking.guests} guests`),
  });
  const accidents = ["the request is lost", "the answer is lost"];
  const submission = new Submission(
    async (content: unknown, key) => {
      const accident = accidents.shift();
      if (accident === "the request is lost") throw new Error(accident);
      const reply = await desk.receive(key, content);
      if (accident) throw new Error(accident);
      return reply;
    },
    () => "0b7f1c1e-demo",
  );

  const request = { name: "Maria Example", phone: "2100000000", guests: 4, time: "2027-01-15T20:30" };
  for (let click = 1; click <= 3; click++) {
    print(`click ${click}`);
    const result = await submission.submit(request).then(
      (reply) =>
        reply.status === 201 ? `the guest sees “booked, ${reply.reference}”` : `status ${reply.status}`,
      (error: Error) => `${error.message}, the guest sees “please try again”`,
    );
    print("  → ", result);
  }
}

scenesForDevices();
await oneScene();
menu();
await booking();
