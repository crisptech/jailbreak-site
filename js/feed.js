// The kill feed on the first screen. Until the game server sends real kills it is decoration (aria-hidden): mostly plain
// role-on-role kills, and now and then one of the lines below. No browser APIs here, so the tests can run it in node.

/** A line: [killer, killer team, weapon, victim, victim team, headshot]. Teams: ct = guards (blue), t = prisoners (red).
    A killer of '' is the world (fall damage, a door, the ball): the feed shows only the victim, like the game. */
export const JOKES = [
  ['Prisoner', 't', 'rifle', 'AFK in armory', 'ct'],
  ['Guard', 'ct', 'pistol', 'it was a freekill', 't'],
  ['Warden', 'ct', 'pistol', 'didnt hear simon', 't'],
  ['vent goblin', 't', 'knife', 'Last guard', 'ct'],
  ['Guard', 'ct', 'rifle', 'vent goblin', 't', true],
  ['lag', 't', 'knife', 'Guard', 'ct'],
  ['dad', 'ct', 'nade', 'son', 't'],
  ['Prisoner', 't', 'pistol', 'Warden who gave LR guns', 'ct'],
  ['Guard', 'ct', 'pistol', '1v1 me', 't', true],
  ['Prisoner', 't', 'knife', 'still reading the MOTD', 'ct'],
  ['Warden', 'ct', 'rifle', 'just joined', 't'],
  ['Guard', 'ct', 'nade', 'the conga line', 't'],
  ['', '', 'world', 'parkour LR', 't'],
  ['everyone', 'ct', 'rifle', 'mic spammer', 't'],
  ['the soccer ball', 't', 'world', 'Warden', 'ct'],
  ['Guard', 'ct', 'pistol', 'hiding in the goal', 't'],
  ['Rebel', 't', 'knife', 'Warden mid-sentence', 'ct'],
  ['Prisoner', 't', 'pistol', 'Guard reloading', 'ct'],
];

export const WEAPONS = ['pistol', 'knife', 'rifle', 'nade', 'world'];
const CT = ['Warden', 'Guard', 'Guard', 'Last guard'];
const T = ['Prisoner', 'Prisoner', 'Rebel', 'Escapee'];

/** How often a joke comes up: about one line in four, never two in a row, and every joke once before any repeats. */
export const JOKE_EVERY = 4;

export function makeFeed(random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  let bag = [];
  let lastWasJoke = true; // the first line is a plain one
  return function next() {
    if (!lastWasJoke && random() < 1 / JOKE_EVERY) {
      if (!bag.length) bag = JOKES.map((_, i) => i).sort(() => random() - 0.5);
      lastWasJoke = true;
      const [killer, kt, weapon, victim, vt, hs = false] = JOKES[bag.pop()];
      return { killer, kt, weapon, victim, vt, hs };
    }
    lastWasJoke = false;
    const guards = random() < 0.5;
    const weapon = pick(['pistol', 'pistol', 'rifle', 'rifle', 'knife', 'nade']);
    return guards
      ? { killer: pick(CT), kt: 'ct', weapon, victim: pick(T), vt: 't', hs: weapon !== 'knife' && weapon !== 'nade' && random() < 0.2 }
      : { killer: pick(T), kt: 't', weapon, victim: pick(CT.filter((n) => n !== 'Last guard')), vt: 'ct', hs: weapon !== 'knife' && weapon !== 'nade' && random() < 0.2 };
  };
}

/** A game weapon name ("weapon_deagle", "hegrenade", "worldspawn") -> one of the feed's icons. */
export function weaponIcon(name) {
  const w = String(name ?? '').toLowerCase().replace(/^weapon_/, '');
  if (w === 'knife') return 'knife';
  if (/^(glock|usp|p228|deagle|elite|fiveseven)$/.test(w)) return 'pistol';
  if (/grenade|^he$/.test(w)) return 'nade';
  if (/^(world|worldspawn|trigger_hurt|prop_physics.*|func_.*|env_.*|)$/.test(w)) return 'world';
  return 'rifle';
}
