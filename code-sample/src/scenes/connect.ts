import type { SceneDirector } from "./director.ts";

/** How far below or above the visible area loading begins */
const NEAR = "100% 0px";

/** Tells a director where its element is. Returns a function that ends the observation. */
export function connect(element: Element, director: SceneDirector, page: Document = document): () => void {
  const watch = (margin: string, change: (inside: boolean) => void): IntersectionObserver => {
    const observer = new IntersectionObserver((entries) => change(entries.at(-1)?.isIntersecting ?? false), {
      rootMargin: margin,
    });
    observer.observe(element);
    return observer;
  };
  const observers = [
    watch(NEAR, (near) => director.update({ near })),
    watch("0px", (visible) => director.update({ visible })),
  ];
  const onTabChange = () => director.update({ awake: page.visibilityState === "visible" });
  page.addEventListener("visibilitychange", onTabChange);

  return () => {
    for (const observer of observers) observer.disconnect();
    page.removeEventListener("visibilitychange", onTabChange);
    director.close();
  };
}
