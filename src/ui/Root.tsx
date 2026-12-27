import { useCallback, useState } from "react";
import App from "./App";
import Splash from "./Splash";

/** The trainer starts only after the intro, so the key that skips it can't also answer a hand. */
export default function Root() {
  const [intro, setIntro] = useState(true);
  const done = useCallback(() => setIntro(false), []);
  return intro ? <Splash onDone={done} /> : <App />;
}
