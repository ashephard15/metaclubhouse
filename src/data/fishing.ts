/**
 * Fishing from Captain Ramses' boat. Each cast reels in the next catch on the list, so every player
 * meets every kind of catch and fills the basket in about nine casts.
 * Every value is said and shown with the catch ("Tilapia = 1 deben"), never only in a total.
 */
export type CatchId = 'tilapia' | 'catfish' | 'perch' | 'puffer' | 'sandal' | 'croc' | 'fossil';

export interface Catch {
  id: CatchId;
  name: string;
  /** deben Ramses pays for it; 0 = not a fish to sell */
  value: number;
  /** pulls on the reel to land it */
  pulls: number;
  kind: 'fish' | 'throw' | 'junk' | 'letgo' | 'clue';
  /** the science or history fact read out when it lands */
  fact: string;
  subject: 'Science' | 'History';
}

export const CATCHES: Record<CatchId, Catch> = {
  tilapia: { id: 'tilapia', name: 'Nile tilapia', value: 1, pulls: 1, kind: 'fish', subject: 'Science',
    fact: 'A Nile tilapia! Mother tilapia keep their eggs, and then their babies, safe inside their mouths.' },
  catfish: { id: 'catfish', name: 'Upside-down catfish', value: 2, pulls: 1, kind: 'fish', subject: 'Science',
    fact: 'An upside-down catfish! It swims belly-up to nibble food from under leaves. Egyptians painted it on tomb walls.' },
  perch: { id: 'perch', name: 'Nile perch', value: 5, pulls: 3, kind: 'fish', subject: 'Science',
    fact: 'A Nile perch! The biggest fish in the river. Some grow longer than a grown-up is tall, so it took 3 pulls.' },
  puffer: { id: 'puffer', name: 'Pufferfish', value: 0, pulls: 1, kind: 'throw', subject: 'Science',
    fact: 'A pufferfish! It gulps water to blow up like a ball so bigger fish cannot swallow it. Its insides are poisonous to eat, so throw it back.' },
  sandal: { id: 'sandal', name: 'An old sandal', value: 0, pulls: 1, kind: 'junk', subject: 'History',
    fact: 'An old sandal! Egyptians wove sandals from papyrus reeds and palm leaves. It is not worth any deben.' },
  croc: { id: 'croc', name: 'A crocodile!', value: 0, pulls: 1, kind: 'letgo', subject: 'Science',
    fact: 'A crocodile is tugging your line! Crocodiles are the hunters at the top of the river food chain. Let go of the line and stay in the boat!' },
  fossil: { id: 'fossil', name: 'A fossil tooth in a cloth', value: 0, pulls: 1, kind: 'clue', subject: 'Science',
    fact: 'A fossil shark tooth wrapped in cloth, with a tag that says Site 12B. Fossils come out of rock, not rivers. Did someone drop this from a boat?' },
};

/** The order catches come up in; after the list it repeats the last three. */
export const CATCH_ORDER: CatchId[] = ['tilapia', 'sandal', 'catfish', 'puffer', 'perch', 'fossil', 'tilapia', 'croc', 'catfish', 'tilapia', 'catfish', 'perch'];

export const FISH_GOAL = 10;
export const BASKET_SIZE = 6;

/** Lines the narrator reads in the fishing game. */
export const FISH_LINES: Record<string, string> = {
  'fish-start': 'Tap Cast to throw your line into the river. Tilapia are worth 1 deben, catfish 2 deben and a Nile perch 5 deben. Fill the basket with 10 deben of fish.',
  'fish-bite': 'A bite! Reel it in!',
  'fish-big': 'It is a big one! Keep reeling!',
  'fish-keep-puffer': 'Ramses will not buy a pufferfish. It is poisonous to eat. Throw it back.',
  'fish-sell': 'Your basket is worth 10 deben or more! Add up the fish to tell Ramses what he owes you.',
  'fish-sell-wrong': 'Not quite. Add the fish one at a time, and keep a running total.',
  'fish-paid': 'Ramses pays you for the whole basket. Well fished, explorer!',
};
