/**
 * Watches the rhythm in which pictures reach the screen and says how sharp the
 * next ones may be: 1 is the full picture, LEAST the coarsest one.
 *
 * Fewer pixels only help while the graphics chip is what holds things up. A
 * screen that shows 30 pictures a second to save its battery, or a processor
 * at its limit, gain nothing. So each step is a trial: without a gain the
 * sharp picture comes back and that rhythm counts as the best there is.
 */
export const LEAST = 0.6;
const GOAL = 1000 / 60;
const WINDOW = 1000; // ms of play that one verdict rests on
const SETTLE = 350; // ms after a change, while buffers are made anew
const LATE = 1.12;
const SMOOTH = 1.04; // a sharper picture has to come without any delay
const GAIN = 0.92;
const CALM = 6; // good windows before a sharper picture is tried
const PROOF = 12; // windows that a sharper picture has to last
const LONGEST = 96;

/** The mean without the slowest tenth: a street that loads is no verdict. */
export function rhythm(times) {
  const kept = [...times]
    .sort((a, b) => a - b)
    .slice(0, Math.ceil(times.length * 0.9));
  return kept.reduce((a, b) => a + b, 0) / kept.length;
}

export function pace() {
  let times = [],
    sum = 0,
    skip = 2500, // the first streets are still being built
    best = GOAL,
    good = 0,
    patience = CALM,
    futile = CALM,
    wait = 0,
    raised = 0,
    /** @type {{ from: number, mean: number, up: boolean } | undefined} */
    trial;
  const self = {
    scale: 1,
    /** The last verdict, ms per picture. */
    mean: GOAL,
    /** Takes the ms since the last picture; true when `scale` has changed. */
    tick(ms) {
      // A tab that was away, or a phone that was locked, says nothing.
      if (!(ms > 0) || ms > 250) return false;
      if (skip > 0) {
        skip -= ms;
        return false;
      }
      times.push(ms);
      if ((sum += ms) < WINDOW) return false;
      self.mean = rhythm(times);
      times = [];
      sum = 0;
      const before = self.scale;
      judge(self.mean);
      if (self.scale === before) return false;
      skip = SETTLE;
      return true;
    },
  };
  function lower(mean) {
    self.scale = Math.max(
      LEAST,
      self.scale * Math.min(0.9, Math.max(0.6, 0.95 * Math.sqrt(GOAL / mean))),
    );
  }
  function judge(mean) {
    if (mean < best * GAIN) best = GOAL;
    const late = mean > best * LATE;
    if (wait > 0) wait--;
    if (raised > 0 && !--raised) patience = Math.max(CALM, patience / 2);
    if (trial?.up) {
      if (mean > best * SMOOTH) {
        self.scale = trial.from;
        patience = Math.min(LONGEST, patience * 2);
      } else raised = PROOF;
      trial = undefined;
      good = 0;
      return;
    }
    if (trial) {
      if (mean < trial.mean * GAIN) {
        trial = undefined;
        futile = CALM;
      } else if (self.scale > LEAST) {
        // A slow screen can hide the first gain, so go all the way once.
        self.scale = LEAST;
        return;
      } else {
        self.scale = trial.from;
        best = Math.max(GOAL, trial.mean);
        trial = undefined;
        wait = futile;
        futile = Math.min(LONGEST, futile * 2);
        good = 0;
        return;
      }
    }
    if (late) {
      good = 0;
      if (self.scale <= LEAST || wait) return;
      if (raised > 0) patience = Math.min(LONGEST, patience * 2);
      raised = 0;
      trial = { from: self.scale, mean, up: false };
      lower(mean);
    } else if (self.scale < 1 && ++good >= patience) {
      trial = { from: self.scale, mean, up: true };
      self.scale = Math.min(1, self.scale * 1.12);
    }
  }
  return self;
}
