import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./lib/api";
import { bandFor, type Band } from "./lib/bands";
import { setAutoSpeak } from "./lib/speech";
import type { ChildProfile } from "./lib/types";
import { Loading } from "./components/ui";
import Setup from "./screens/Setup";
import Hub from "./screens/Hub";
import SubjectScreen from "./screens/Subject";
import Player from "./screens/Player";
import Ask from "./screens/Ask";
import Pappy from "./screens/Pappy";
import AvatarPick from "./screens/AvatarPick";

/** Current hash route, e.g. "#/play/science-weather-lesson-sprout-01" → ["play", "science-…"]. */
function useRoute(): string[] {
  const read = () => window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

export type Learner = ChildProfile & { band: Band };

/** Read-aloud: Pappy's setting if he chose one, otherwise on for the youngest two levels. */
export const readsAloud = (c: Learner) => c.readAloud ?? (c.band === "seedling" || c.band === "sprout");

export default function App() {
  const route = useRoute();
  const [child, setChild] = useState<Learner | null | undefined>(undefined);

  const loadMe = useCallback(() => {
    api
      .me()
      .then(({ child }) => setChild({ ...child, band: bandFor(child.birthDate, child.bandOverride) }))
      .catch((e) => setChild(e instanceof ApiError && e.status === 401 ? null : null));
  }, []);

  useEffect(loadMe, [loadMe]);

  // Age band drives sizes and colors through CSS variables.
  useEffect(() => {
    document.documentElement.dataset.band = route[0] === "pappy" ? "adventurer" : (child?.band ?? "sprout");
    setAutoSpeak(child ? readsAloud(child) : true);
  }, [child, route]);

  // Pappy's Dashboard works on any device, set up or not.
  if (route[0] === "pappy") return <Pappy onDeviceChanged={loadMe} />;

  if (child === undefined) return <Loading />;
  if (child === null || route[0] === "setup") return <Setup onDone={loadMe} />;
  if (!child.avatar) return <AvatarPick child={child} onDone={loadMe} />;

  switch (route[0]) {
    case "subject":
      return <SubjectScreen child={child} subject={route[1]} />;
    case "play":
      return <Player key={route[1]} child={child} moduleId={route[1]} />;
    case "ask":
      return <Ask child={child} />;
    case "buddy":
      return <AvatarPick child={child} onDone={loadMe} />;
    default:
      return <Hub child={child} />;
  }
}
