// Emberfall tuning: world size, day length, drain rates, recipe costs.
// Every number the game balances on lives here so the other files stay logic-only.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2560;
export const WORLD_H = 1760;

export const DAY_SECONDS = 170;          // one full dawn-to-dawn cycle
export const NIGHT_START = 0.60;         // cycle fraction where night begins
export const NIGHT_END = 0.96;           // cycle fraction where night ends

export const HUNGER_DRAIN = 100 / 260;   // hunger points per second
export const STARVE_DRAIN = 2.2;         // health per second while hunger is empty
export const BERRY_HUNGER = 18;          // hunger restored by a raw berry
export const ROAST_HUNGER = 32;          // hunger restored by roast berries
export const ROAST_HEAL = 6;             // health restored by roast berries

export const FIRE_FUEL_MAX = 100;
export const FIRE_FUEL_DRAIN = 100 / 95; // a full campfire burns about 95 seconds
export const FIRE_FUEL_PER_WOOD = 34;    // one log thrown on the fire
export const RAIN_FUEL_MULT = 2.1;       // rain eats the fire faster

export const WOLF_BITE = 8;
export const WOLF_HITS_TO_FELL = 3;
export const SWING_RANGE = 74;
export const GATHER_RANGE = 86;

export const ALPHA_BITE = 12;           // the alpha gloam wolf hits harder
export const ALPHA_HITS_TO_FELL = 6;
export const BOAR_HITS_TO_FELL = 4;
export const BOAR_CHARGE_DAMAGE = 12;    // a full-speed boar charge
export const BOAR_GORE = 5;              // a glancing boar bump
export const BOAR_TERRITORY = 150;       // how close you may come to its thicket
export const WRAITH_HITS_TO_FELL = 2;
export const WRAITH_TOUCH = 7;           // the wraith's cold touch
export const WRAITH_LIGHT_FEAR = 46;     // firelight strength that stops a wraith

export const MEAT_HUNGER_RAW = 12;       // raw meat, eaten on the move
export const ROAST_MEAT_HUNGER = 45;     // a proper cooked meal
export const ROAST_MEAT_HEAL = 10;
export const TRAP_DAMAGE = 2;            // a spike trap's bite
export const BLADE_COST = 3;             // ember shards for the Ember Blade

export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 5 }, blurb: 'Light, warmth, cooking. Wolves will not cross its glow.' },
  { id: 'torch', name: 'Torch', cost: { wood: 2, stone: 1 }, blurb: 'A carried flame. Its glow keeps the gloam wolves back.' },
  { id: 'wall', name: 'Palisade Wall', cost: { wood: 3 }, blurb: 'A stout wall of stakes. Wolves cannot pass it.' },
  { id: 'leanto', name: 'Lean-to Shelter', cost: { wood: 6, stone: 2 }, blurb: 'Rest beside it: hunger drains half as fast, rain stays off.' },
  { id: 'trap', name: 'Spike Trap', cost: { wood: 2, stone: 1 }, blurb: 'Hidden stakes. Wounds and slows whatever steps in.' },
  { id: 'lantern', name: 'Lantern Post', cost: { wood: 3, stone: 1 }, blurb: 'A standing light. Pushes back the dark and the wraiths.' },
  { id: 'roast', name: 'Roast Berries', cost: { berries: 2 }, blurb: 'Needs a lit campfire near. Restores much more than raw fruit.' },
  { id: 'roastmeat', name: 'Roast Meat', cost: { meat: 1 }, blurb: 'Needs a lit campfire near. A real meal: +45 food, +10 HP.' },
  { id: 'blade', name: 'Ember Blade', cost: { shards: 3 }, blurb: 'Forge from ember shards. Every swing hits twice as hard.' },
];
