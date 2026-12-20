/**
 * Practice missions a teacher can send a student who is struggling with a skill.
 * Each path climbs from the very basics (step 1) to the level of the game's own questions (step 4).
 * A step = a short voiced lesson with a drawn picture, then 3 questions; 2 of 3 right unlocks the next step.
 */
export type Subject = 'Math' | 'Science' | 'History';

/** Pictures the practice panel draws (no image files needed). */
export type Visual =
  | { k: 'groups'; groups: number; each: number }
  | { k: 'array'; rows: number; cols: number; note?: string }
  | { k: 'share'; total: number; groups: number }
  | { k: 'bars'; a: [string, number]; b: [string, number] }
  | { k: 'ruler'; m: number }
  | { k: 'rect'; w: string; h: string; square?: boolean }
  | { k: 'blocks'; hundreds?: number; tens: number; ones: number }
  | { k: 'numerals'; n: number; legend?: boolean }
  | { k: 'layers'; labels: string[] }
  | { k: 'steps'; items: string[] }
  /** pictures from the game's own art, each with a label that says what it is */
  | { k: 'pics'; items: { src: string; label: string }[]; note?: string; arrows?: boolean }
  | { k: 'table'; head: [string, string]; rows: [string, string][] }
  | { k: 'swap'; a: [string, string]; b: [string, string] }
  | { k: 'scale'; left: string; right: string; note: string }
  | { k: 'ramp' }
  | { k: 'triangle'; sides: [string, string, string]; center: string; note: string }
  | { k: 'cartouche' }
  | { k: 'nile'; travel?: boolean }
  | { k: 'pyramid' }
  | { k: 'grid' };

export interface PracticeQ { q: string; options: [string, string, string]; answer: 0 | 1 | 2; why: string }
/**
 * An animated worked example ("Show me how"): one example solved step by step, a frame at a time,
 * each frame with a spoken caption. Captions come from demoCaptions() so the voice and the picture always agree.
 */
export type Demo =
  | { k: 'groups'; groups: number; each: number }
  | { k: 'array'; rows: number; cols: number }
  | { k: 'line'; start: number; hop: number; hops: number; end: string }
  | { k: 'share'; total: number; groups: number }
  | { k: 'chunk'; total: number; size: number }
  | { k: 'fit'; big: number; small: number; unit: string }
  | { k: 'combine'; a: number; b: number }
  | { k: 'takeaway'; a: number; b: number }
  | { k: 'maketen'; a: number; b: number }
  | { k: 'compare'; a: number; b: number }
  | { k: 'column'; a: number; b: number; op: '+' | '-' }
  | { k: 'split'; a: number; b: number }
  | { k: 'perimeter'; w: number; h: number; unit: string }
  | { k: 'numerals'; n: number }
  | { k: 'ruler'; m: number };

export interface PracticeStep { title: string; learn: string; visual?: Visual; demo?: Demo; qs: [PracticeQ, PracticeQ, PracticeQ] }
export interface SkillPath { id: string; subject: Subject; title: string; blurb: string; steps: [PracticeStep, PracticeStep, PracticeStep, PracticeStep] }

const q = (text: string, options: [string, string, string], answer: 0 | 1 | 2, why: string): PracticeQ => ({ q: text, options, answer, why });

export const SKILLS: SkillPath[] = [
  // ================= MATH =================
  {
    id: 'm-add', subject: 'Math', title: 'Addition', blurb: 'Putting together, counting on, making ten, and carrying',
    steps: [
      { title: 'Putting together', learn: 'Adding means putting groups together to find how many there are in all. 3 scarabs and 4 more scarabs make 7 scarabs. We write it 3 + 4 = 7.', demo: { k: 'combine', a: 3, b: 4 },
        qs: [q('2 dates and 3 more dates. How many dates in all?', ['5', '6', '4'], 0, '2 + 3 = 5.'),
             q('Which one means adding?', ['Taking some away', 'Putting groups together', 'Sharing equally'], 1, 'Adding puts groups together.'),
             q('4 + 4 = ?', ['6', '9', '8'], 2, 'Two groups of 4 make 8.')] },
      { title: 'Counting on', learn: 'Start at the bigger number and count on. For 8 + 5, start at 8, then count 5 more: 9, 10, 11, 12, 13.', demo: { k: 'line', start: 8, hop: 1, hops: 5, end: 'We landed on 13. So 8 + 5 = 13.' },
        qs: [q('Start at 6 and count on 3. Where do you land?', ['8', '9', '10'], 1, '7, 8, 9: you land on 9.'),
             q('7 + 4 = ?', ['10', '12', '11'], 2, 'Start at 7, count on 4: 8, 9, 10, 11.'),
             q('To add 9 + 3, which number should you start at?', ['9', '3', '0'], 0, 'Start at the bigger number: fewer counts.')] },
      { title: 'Make a ten', learn: 'Tens are easy to add. For 8 + 5, move 2 from the 5 to make the 8 into 10. Then 10 + 3 = 13.', demo: { k: 'maketen', a: 8, b: 5 },
        qs: [q('For 8 + 6, how many does 8 need to make 10?', ['2', '4', '6'], 0, '8 + 2 = 10.'),
             q('9 + 5 is the same as 10 + ?', ['5', '4', '6'], 1, 'Move 1 from the 5 to the 9: 10 + 4.'),
             q('7 + 6 = ?', ['12', '14', '13'], 2, '7 + 3 = 10, then 3 more: 13.')] },
      { title: 'Adding bigger numbers', learn: 'Line up the tens and the ones. Add the ones first. If the ones make 10 or more, carry a ten over to the tens column.', demo: { k: 'column', a: 27, b: 15, op: '+' },
        qs: [q('27 + 15 = ?', ['32', '42', '312'], 1, 'Ones: 7 + 5 = 12, write 2 and carry 1. Tens: 2 + 1 + 1 = 4. Answer 42.'),
             q('A dig pit has sides of 6, 4, 6 and 4 m. How far is it all the way around?', ['20 m', '24 m', '10 m'], 0, '6 + 4 + 6 + 4 = 20 m.'),
             q('Nefer has 36 deben and earns 25 more. How many deben now?', ['51', '511', '61'], 2, 'Ones: 6 + 5 = 11, write 1 carry 1. Tens: 3 + 2 + 1 = 6. Answer 61.')] },
    ],
  },
  {
    id: 'm-subtract', subject: 'Math', title: 'Subtraction', blurb: 'Taking away, counting back, finding the difference, and borrowing',
    steps: [
      { title: 'Taking away', learn: 'Subtracting means taking some away and counting what is left. 7 dates, eat 3: 4 are left. We write it 7 − 3 = 4.', demo: { k: 'takeaway', a: 7, b: 3 },
        qs: [q('5 scarabs, and 2 fly away. How many are left?', ['3', '7', '2'], 0, '5 − 2 = 3.'),
             q('Which one means subtracting?', ['Adding more', 'Taking away', 'Sharing'], 1, 'Subtracting takes some away.'),
             q('9 − 4 = ?', ['6', '13', '5'], 2, 'Take 4 away from 9: 5 left.')] },
      { title: 'Counting back', learn: 'To take away a small number, count back. For 12 − 4, start at 12 and count back 4: 11, 10, 9, 8.', demo: { k: 'line', start: 12, hop: -1, hops: 4, end: 'We landed on 8. So 12 − 4 = 8.' },
        qs: [q('Start at 10 and count back 3. Where do you land?', ['7', '13', '8'], 0, '9, 8, 7: you land on 7.'),
             q('15 − 2 = ?', ['17', '13', '12'], 1, 'Count back 2: 14, 13.'),
             q('Counting back by 1s from 20, what comes after 19?', ['20', '21', '18'], 2, 'Counting back goes down: 20, 19, 18.')] },
      { title: 'How many more?', learn: 'To find how many more one group has, match them up in pairs. The ones without a partner are the difference. 9 compared with 5: 4 more.', demo: { k: 'compare', a: 9, b: 5 },
        qs: [q('Amira has 9 shells and Nour has 5. How many more does Amira have?', ['14', '4', '5'], 1, '9 − 5 = 4 more.'),
             q('A 10 m boat and a 6 m boat. How much longer is the big boat?', ['4 m', '16 m', '6 m'], 0, '10 − 6 = 4 m longer.'),
             q('Which question asks for the difference?', ['How many in all?', 'How many in each?', 'How many more?'], 2, '"How many more" means subtract to find the difference.')] },
      { title: 'Subtracting bigger numbers', learn: 'Line up the tens and the ones. Start with the ones. If there are not enough ones, borrow: break one ten into 10 ones.', demo: { k: 'column', a: 42, b: 17, op: '-' },
        qs: [q('42 − 17 = ?', ['35', '25', '59'], 1, 'Borrow a ten: 12 − 7 = 5 ones, 3 − 1 = 2 tens. Answer 25.'),
             q('The Great Pyramid was 146 m tall. Now it is about 138 m. How many meters shorter is it?', ['8 m', '12 m', '284 m'], 0, '146 − 138 = 8 m.'),
             q('Ahmose had 50 deben and spent 24. How many are left?', ['36', '74', '26'], 2, 'Borrow a ten: 10 − 4 = 6 ones, 4 − 2 = 2 tens. Answer 26.')] },
    ],
  },
  {
    id: 'm-multiply', subject: 'Math', title: 'Multiplication', blurb: 'Equal groups, arrays, times facts and word problems',
    steps: [
      { title: 'Equal groups', demo: { k: 'groups', groups: 3, each: 4 }, learn: 'Multiplying means adding equal groups. 3 baskets with 4 dates in each is 4 + 4 + 4, which makes 12. We write it 3 × 4 = 12.', visual: { k: 'groups', groups: 3, each: 4 },
        qs: [q('2 baskets have 5 dates in each. How many dates?', ['7', '10', '12'], 1, '5 + 5 = 10, so 2 × 5 = 10.'),
             q('Which adds up 4 groups of 2 scarabs?', ['2 + 2 + 2 + 2', '4 + 2', '4 + 4 + 4'], 0, '4 groups of 2 means adding 2 four times.'),
             q('3 groups of 3 beads. How many beads?', ['6', '12', '9'], 2, '3 + 3 + 3 = 9, so 3 × 3 = 9.')] },
      { title: 'Arrays', demo: { k: 'array', rows: 3, cols: 5 }, learn: 'Things in rows and columns make an array. 3 rows of 5 trilobites is 3 × 5 = 15. Turn it sideways and it is 5 × 3: still 15!', visual: { k: 'array', rows: 3, cols: 5, note: 'Turn it sideways: 5 rows of 3. 5 \u00d7 3 = 15 too!' },
        qs: [q('2 rows of 6 jars. How many jars?', ['8', '12', '14'], 1, '6 + 6 = 12, so 2 × 6 = 12.'),
             q('An array has 4 rows of 3. Which array has the same number?', ['3 rows of 4', '4 rows of 4', '3 rows of 3'], 0, 'Turning an array doesn\u2019t change how many: 4 × 3 = 3 × 4 = 12.'),
             q('5 rows of 2 stones. How many stones?', ['7', '12', '10'], 2, 'Count by 2s five times: 2, 4, 6, 8, 10.')] },
      { title: 'Times facts', demo: { k: 'line', start: 0, hop: 5, hops: 4, end: '4 hops of 5 land on 20. So 4 × 5 = 20.' }, learn: 'Skip-counting finds a times fact fast. For 4 × 5, count by 5s four times: 5, 10, 15, 20. So 4 × 5 = 20.', visual: { k: 'groups', groups: 4, each: 5 },
        qs: [q('4 × 5 = ?', ['9', '20', '25'], 1, 'Count by 5s four times: 5, 10, 15, 20.'),
             q('3 × 6 = ?', ['18', '16', '9'], 0, 'Count by 6s three times: 6, 12, 18.'),
             q('2 × 8 = ?', ['10', '14', '16'], 2, 'Double 8 is 16.')] },
      { title: 'Game level', demo: { k: 'array', rows: 4, cols: 5 }, learn: 'Word problems hide multiplication. Look for words like each, every or per. Find how many groups and how many in each group, then multiply.',
        qs: [q('Amira\u2019s display has 4 shelves with 5 trilobites on each. How many trilobites?', ['20', '9', '45'], 0, '4 groups of 5: 4 × 5 = 20.'),
             q('Nefer sells dates for 2 deben a basket. How much for 3 baskets?', ['5', '8', '6'], 2, '3 baskets × 2 deben = 6 deben.'),
             q('The Nile rises 2 cubits a week for 4 weeks. How many cubits in all?', ['8', '6', '10'], 0, '4 weeks × 2 cubits = 8 cubits.')] },
    ],
  },
  {
    id: 'm-divide', subject: 'Math', title: 'Division and comparing', blurb: 'Sharing, division facts, halves and "how many times longer"',
    steps: [
      { title: 'Sharing equally', demo: { k: 'share', total: 12, groups: 3 }, learn: 'Dividing means sharing equally. 12 coins shared by 3 explorers gives each one 4 coins. We write it 12 ÷ 3 = 4.', visual: { k: 'share', total: 12, groups: 3 },
        qs: [q('8 dates shared by 2 friends. How many each?', ['4', '6', '10'], 0, 'Share 8 into 2 equal groups: 4 each.'),
             q('10 beads go into 5 bags, the same in each. How many in a bag?', ['5', '2', '15'], 1, '10 ÷ 5 = 2, because 5 × 2 = 10.'),
             q('9 stones make 3 equal piles. How many in each pile?', ['6', '12', '3'], 2, '9 ÷ 3 = 3, because 3 × 3 = 9.')] },
      { title: 'Division undoes multiplication', demo: { k: 'chunk', total: 12, size: 4 }, learn: 'Division is multiplication backwards. Because 3 × 4 = 12, we know 12 ÷ 3 = 4 and 12 ÷ 4 = 3. Half of a number is the same as dividing by 2.', visual: { k: 'array', rows: 3, cols: 4, note: 'So 12 \u00f7 3 = 4 and 12 \u00f7 4 = 3.' },
        qs: [q('5 × 4 = 20, so 20 ÷ 5 = ?', ['4', '15', '25'], 0, 'Division undoes multiplication: 20 ÷ 5 = 4.'),
             q('16 ÷ 4 = ?', ['12', '4', '8'], 1, '4 × 4 = 16, so 16 ÷ 4 = 4.'),
             q('What is half of 18?', ['9', '16', '8'], 0, 'Half means 18 ÷ 2 = 9.')] },
      { title: 'How many times longer?', demo: { k: 'fit', big: 12, small: 3, unit: 'm' }, learn: 'To find how many times longer one thing is, divide the big length by the small one. A 12 m boat next to a 3 m boat: 12 ÷ 3 = 4, so it is 4 times as long.', visual: { k: 'bars', a: ['12 m boat', 12], b: ['3 m boat', 3] },
        qs: [q('A 10 m rope and a 2 m rope. How many times longer is the big rope?', ['5', '8', '12'], 0, '10 ÷ 2 = 5 times longer.'),
             q('A 6 m crocodile and a 3 m crocodile. How many times longer is the big one?', ['3', '9', '2'], 2, '6 ÷ 3 = 2 times longer.'),
             q('A 20 cm bone and a 5 cm bone. How many times as long is the big bone?', ['15', '4', '25'], 1, '20 ÷ 5 = 4 times as long.')] },
      { title: 'Game level', demo: { k: 'fit', big: 12, small: 4, unit: 'm' }, learn: 'In the game, compare animals by dividing, and find halves by dividing by 2. Check your answer by multiplying back.', visual: { k: 'bars', a: ['Sarcosuchus 12 m', 12], b: ['Nile crocodile 4 m', 4] },
        qs: [q('Sarcosuchus was 12 m long. A Nile crocodile is 4 m. How many times longer was Sarcosuchus?', ['3', '8', '16'], 0, '12 ÷ 4 = 3. Check: 3 × 4 = 12.'),
             q('Basilosaurus was 18 m long. Half of it was the tail end. How long was the tail end?', ['6 m', '9 m', '16 m'], 1, 'Half of 18 is 18 ÷ 2 = 9 m.'),
             q('24 baskets are loaded equally onto 4 boats. How many baskets on each boat?', ['20', '28', '6'], 2, '24 ÷ 4 = 6. Check: 4 × 6 = 24.')] },
    ],
  },
  {
    id: 'm-measure', subject: 'Math', title: 'Measuring and units', blurb: 'Meters and centimeters, converting, half meters',
    steps: [
      { title: 'Meters and centimeters', demo: { k: 'ruler', m: 1 }, learn: 'We measure length in units. A meter is about one big step. A centimeter is tiny, about as wide as your finger. 100 centimeters make 1 meter. On our ruler each little space is 10 centimeters, so 10 spaces make 1 meter.', visual: { k: 'ruler', m: 1 },
        qs: [q('Which unit is best for measuring a whale?', ['centimeters', 'meters', 'grams'], 1, 'Whales are huge, so we use the big unit: meters. Grams measure weight, not length.'),
             q('How many centimeters make 1 meter?', ['100', '10', '1,000'], 0, '100 cm = 1 m.'),
             q('Which is longer?', ['1 meter', '50 centimeters', 'They are the same'], 0, '1 m is 100 cm, which is longer than 50 cm.')] },
      { title: 'Changing meters to centimeters', demo: { k: 'ruler', m: 3 }, learn: 'To turn meters into centimeters, multiply by 100. So 3 m = 300 cm. To go back from centimeters to meters, divide by 100.', visual: { k: 'ruler', m: 3 },
        qs: [q('2 m = how many cm?', ['20', '200', '2,000'], 1, '2 × 100 = 200 cm.'),
             q('5 m = how many cm?', ['500', '50', '5,000'], 0, '5 × 100 = 500 cm.'),
             q('400 cm = how many m?', ['40', '4', '400'], 1, '400 ÷ 100 = 4 m.')] },
      { title: 'Half meters', demo: { k: 'ruler', m: 2.5 }, learn: '2.5 m means 2 and a half meters. Half a meter is 50 cm. So 2.5 m is 200 cm plus 50 cm, which is 250 cm.', visual: { k: 'ruler', m: 2.5 },
        qs: [q('Half a meter is how many centimeters?', ['5', '50', '25'], 1, 'Half of 100 cm is 50 cm.'),
             q('1.5 m = how many cm?', ['150', '15', '105'], 0, '1 m = 100 cm, plus half a meter = 50 cm: 150 cm.'),
             q('3.5 m = how many cm?', ['305', '35', '350'], 2, '300 cm + 50 cm = 350 cm.')] },
      { title: 'Game level', visual: { k: 'grid' }, demo: { k: 'line', start: 0, hop: 50, hops: 2, end: '2 steps of 50 km is 100 km.' }, learn: 'On the dig grid each square is 1 meter. Count the squares, then change the units if the question asks for centimeters. Read the units in every question!',
        qs: [q('A fossil is 2.5 m east of the stake. How many centimeters is that?', ['25', '250', '205'], 1, '2.5 m = 200 cm + 50 cm = 250 cm.'),
             q('An explorer drinks 4 liters of water a day. How many liters for 3 days?', ['12', '7', '43'], 0, '3 days × 4 liters = 12 liters.'),
             q('On the map, 1 step of the scale bar is 50 km. The valley is 2 steps away. How far?', ['52 km', '25 km', '100 km'], 2, '2 × 50 km = 100 km.')] },
    ],
  },
  {
    id: 'm-perimeter', subject: 'Math', title: 'Shapes and perimeter', blurb: 'Adding sides, squares, multiplying big numbers',
    steps: [
      { title: 'All the way around', demo: { k: 'perimeter', w: 4, h: 3, unit: 'm' }, learn: 'Perimeter is the distance all the way around a shape. Walk around the edge and add up every side.', visual: { k: 'rect', w: '4 m', h: '3 m' },
        qs: [q('A rectangle has sides of 4, 3, 4 and 3 m. What is its perimeter?', ['7 m', '12 m', '14 m'], 2, '4 + 3 + 4 + 3 = 14 m.'),
             q('How many sides does a square have?', ['4', '3', '5'], 0, 'A square has 4 sides, all the same length.'),
             q('A triangle has sides of 2, 3 and 4 cm. What is its perimeter?', ['9 cm', '24 cm', '7 cm'], 0, '2 + 3 + 4 = 9 cm.')] },
      { title: 'Squares', demo: { k: 'perimeter', w: 5, h: 5, unit: 'm' }, learn: 'A square has 4 equal sides, so its perimeter is 4 times one side. A square with 5 m sides has a perimeter of 4 × 5 = 20 m.', visual: { k: 'rect', w: '5 m', h: '5 m', square: true },
        qs: [q('A square has 3 m sides. What is its perimeter?', ['9 m', '12 m', '6 m'], 1, '4 × 3 = 12 m.'),
             q('A square has 10 cm sides. What is its perimeter?', ['40 cm', '14 cm', '100 cm'], 0, '4 × 10 = 40 cm.'),
             q('A square\u2019s perimeter is 8 m. How long is each side?', ['4 m', '2 m', '6 m'], 1, '8 ÷ 4 = 2 m.')] },
      { title: 'Multiplying big numbers', demo: { k: 'split', a: 4, b: 230 }, learn: 'For big sides, multiply in parts. 4 × 230 is 4 × 200 = 800, plus 4 × 30 = 120. Add them: 800 + 120 = 920.',
        qs: [q('4 × 100 = ?', ['400', '104', '40'], 0, '4 hundreds = 400.'),
             q('4 × 25 = ?', ['29', '100', '80'], 1, '4 × 20 = 80 and 4 × 5 = 20; 80 + 20 = 100.'),
             q('4 × 120 = ?', ['124', '420', '480'], 2, '4 × 100 = 400 and 4 × 20 = 80; 400 + 80 = 480.')] },
      { title: 'Game level', demo: { k: 'perimeter', w: 230, h: 230, unit: 'm' }, learn: 'The Great Pyramid sits on a square base. To find the distance around it, multiply one side by 4.', visual: { k: 'rect', w: '230 m', h: '230 m', square: true },
        qs: [q('The Great Pyramid\u2019s square base has sides of about 230 m. What is its perimeter?', ['234 m', '920 m', '460 m'], 1, '4 × 230 = 800 + 120 = 920 m.'),
             q('A square stone block has 2 m sides. What is its perimeter?', ['8 m', '4 m', '6 m'], 0, '4 × 2 = 8 m.'),
             q('A dig pit is a rectangle 6 m long and 4 m wide. What is its perimeter?', ['10 m', '24 m', '20 m'], 2, '6 + 4 + 6 + 4 = 20 m.')] },
    ],
  },
  {
    id: 'm-numerals', subject: 'Math', title: 'Place value and Egyptian numbers', blurb: 'Ones, tens and hundreds, then reading Egyptian numerals',
    steps: [
      { title: 'Place value', demo: { k: 'numerals', n: 23 }, learn: 'Every digit has a place. In 23, the 2 means 2 tens, which is 20, and the 3 means 3 ones. So 23 is 20 + 3.', visual: { k: 'blocks', tens: 2, ones: 3 },
        qs: [q('In 47, what does the 4 mean?', ['4 ones', '4 tens', '4 hundreds'], 1, 'The 4 is in the tens place: 40.'),
             q('2 tens and 6 ones make which number?', ['26', '62', '8'], 0, '20 + 6 = 26.'),
             q('Which number has 5 hundreds?', ['50', '15', '512'], 2, 'In 512, the 5 is in the hundreds place: 500.')] },
      { title: 'Egyptian symbols', demo: { k: 'numerals', n: 111 }, learn: 'Egyptians wrote numbers with pictures. A stroke means 1. A heel bone, shaped like an arch, means 10. A coil of rope means 100.', visual: { k: 'numerals', n: 111, legend: true },
        qs: [q('What is the heel bone ∩ worth?', ['1', '10', '100'], 1, 'The heel bone means 10.'),
             q('What number is | | | ?', ['3', '30', '111'], 0, 'Three strokes: 1 + 1 + 1 = 3.'),
             q('What number is ∩ ∩ ?', ['2', '11', '20'], 2, 'Two heel bones: 10 + 10 = 20.')] },
      { title: 'Reading Egyptian numbers', demo: { k: 'numerals', n: 32 }, learn: 'To read an Egyptian number, add up the symbols. Three heel bones and two strokes is 10 + 10 + 10 + 1 + 1, which is 32.', visual: { k: 'numerals', n: 32 },
        qs: [q('What number is ∩ | | | | ?', ['14', '41', '5'], 0, '10 + 4 ones = 14.'),
             q('What number is ∩ ∩ ∩ ∩ | ?', ['5', '41', '14'], 1, '4 tens = 40, plus 1 = 41.'),
             q('How would a scribe write 12?', ['∩ | |', '| ∩ ∩', '∩ ∩ |'], 0, '12 = one ten and two ones: ∩ | |.')] },
      { title: 'Game level', demo: { k: 'numerals', n: 23 }, learn: 'Ahmose the scribe uses these symbols in the market. Count the tens first, then the ones.', visual: { k: 'numerals', n: 23 },
        qs: [q('What number is ∩ ∩ | | | ?', ['5', '23', '32'], 1, '2 tens = 20, plus 3 ones = 23.'),
             q('A coil of rope, one heel bone and two strokes. What number?', ['112', '13', '1,102'], 0, '100 + 10 + 2 = 112.'),
             q('How would a scribe write 31?', ['| | | ∩', '∩ | | |', '∩ ∩ ∩ |'], 2, '31 = three tens and one one: ∩ ∩ ∩ |.')] },
    ],
  },
  // ================= SCIENCE =================
  {
    id: 's-fossils', subject: 'Science', title: 'How fossils form', blurb: 'What fossils are, how they form, and what they tell us',
    steps: [
      { title: 'What is a fossil?', visual: { k: 'pics', items: [{ src: 'trilobite', label: 'Shell: trilobite' }, { src: 'whale-tooth', label: 'Tooth: whale' }, { src: 'camp-fossil-fish', label: 'Bones: fish' }], note: 'All of these turned to stone long, long ago.' }, learn: 'A fossil is what is left of a living thing from long, long ago: a bone, a shell, a tooth, or a footprint or leaf pressed into rock.',
        qs: [q('Which one could be a fossil?', ['A dinosaur footprint in rock', 'A plastic toy', 'A rain cloud'], 0, 'Fossils are traces of ancient living things kept in rock.'),
             q('Where are most fossils found?', ['In the sky', 'In rock', 'In rivers of lava'], 1, 'Fossils are kept in rock, often rock that formed from mud or sand.'),
             q('A fossil shell tells us that…', ['shells are made of stone', 'it rained yesterday', 'a sea animal lived there long ago'], 2, 'A fossil is evidence of a living thing from the past.')] },
      { title: 'How a bone becomes stone', learn: 'First an animal dies. Mud or sand buries it quickly. Over a very long time, minerals in the water fill the bone and turn it to stone. Much later, rock wears away and the fossil is found.', visual: { k: 'steps', items: ['Animal dies', 'Buried in mud', 'Minerals fill the bone', 'Rock wears away: found!'] },
        qs: [q('What has to happen soon after the animal dies?', ['It is buried quickly by mud or sand', 'It is left in the sun', 'It floats away'], 0, 'Fast burial keeps the bones safe from air and scavengers.'),
             q('What turns a buried bone into stone?', ['Fire', 'Minerals in water', 'Wind'], 1, 'Water carries minerals that slowly fill the bone and harden.'),
             q('How long does it take to make a fossil?', ['A few days', 'One year', 'Thousands to millions of years'], 2, 'Fossils form very slowly, over thousands to millions of years.')] },
      { title: 'Why fossils are rare', visual: { k: 'table', head: ['\u2717 Usually lost', '\u2713 Can become a fossil'], rows: [['Soft body parts', 'Bones, teeth, shells'], ['Left out in the air', 'Buried fast in mud'], ['Eaten by animals', 'Hidden away from air']] }, learn: 'Most living things rot away or get eaten, so they never become fossils. Only the ones buried fast, away from air, have a chance. Hard parts like bones, teeth and shells last best.',
        qs: [q('Which part of an animal is most likely to become a fossil?', ['Its fur', 'Its teeth', 'Its eyes'], 1, 'Hard parts like teeth, bones and shells last longest.'),
             q('Why don\u2019t most animals become fossils?', ['They rot or get eaten first', 'They are too small', 'Fossils only form in zoos'], 0, 'Without fast burial, the remains break down.'),
             q('A jellyfish fossil is very rare. Why?', ['Jellyfish never lived long ago', 'Jellyfish live in trees', 'Jellyfish have no hard parts'], 2, 'Soft bodies rot quickly, so they are rarely kept.')] },
      { title: 'Game level', visual: { k: 'pics', items: [{ src: 'ammonite', label: 'Ammonite: cousin of the octopus' }, { src: 'trilobite', label: 'Trilobite: crawled on the sea floor' }], note: 'Sea fossils on dry land = this land was once under the sea.' }, learn: 'Fossils are clues. Sea fossils found high on land mean the land was once under the sea. Ammonites are related to today\u2019s octopus and nautilus, and trilobites crawled on ancient ocean floors.',
        qs: [q('Ammonite fossils are found high on a mountain. What does that tell scientists?', ['Ammonites could climb', 'The rock was once under the sea', 'It rained fossils'], 1, 'Sea animals there mean the rock formed under the sea, then rose up.'),
             q('Ammonites are related to which living animals?', ['Octopus and nautilus', 'Crabs', 'Snails only'], 0, 'Ammonites had tentacles and a coiled shell, like the nautilus.'),
             q('How does a bone become a fossil?', ['It freezes solid', 'Someone paints it gray', 'Buried fast, then minerals turn it to stone'], 2, 'Fast burial, then minerals slowly replace the bone.')] },
    ],
  },
  {
    id: 's-layers', subject: 'Science', title: 'Rock layers', blurb: 'How layers stack up, which is oldest, and what fossils say about the past',
    steps: [
      { title: 'Layers stack up', learn: 'Rock forms in layers, like a stack of pancakes. Sand and mud settle on top of what was already there, and slowly harden into rock.', visual: { k: 'layers', labels: ['Newest layer', 'Middle layer', 'Oldest layer'] },
        qs: [q('Where does a new layer of mud settle?', ['On top', 'At the bottom', 'In the middle'], 0, 'New layers always settle on top of older ones.'),
             q('Rock layers are like…', ['a stack of pancakes', 'a ball of string', 'a puddle'], 0, 'Each new layer goes on top, like pancakes in a stack.'),
             q('What do mud and sand slowly turn into?', ['Water', 'Rock', 'Air'], 1, 'Pressed down over a long time, they harden into rock.')] },
      { title: 'Oldest at the bottom', learn: 'Because new layers go on top, the bottom layer formed first. In layers that haven\u2019t been disturbed, the deepest layer is the oldest and the top is the youngest.', visual: { k: 'layers', labels: ['Youngest', 'Younger', 'Older', 'Oldest'] },
        qs: [q('Which layer is the oldest?', ['The top one', 'The bottom one', 'They are all the same age'], 1, 'The bottom layer was laid down first.'),
             q('A fossil is found in the top layer. Compared with fossils lower down, it is…', ['younger', 'older', 'the same age'], 0, 'Higher layers formed later, so their fossils are younger.'),
             q('To find older fossils, scientists dig…', ['higher', 'sideways only', 'deeper'], 2, 'Deeper layers are older.')] },
      { title: 'Fossils show the past', learn: 'Fossils tell us what a place was like. Shark teeth and coral mean a sea. Sand dollars mean a shallow, sandy sea. Mangrove roots mean a muddy shoreline.', visual: { k: 'layers', labels: ['Desert sand', 'Mangrove roots: shore', 'Sand dollars: shallow sea', 'Shark teeth: open sea'] },
        qs: [q('A layer has shark teeth and coral. It was once…', ['a desert', 'a sea', 'a forest'], 1, 'Sharks and coral live in the sea.'),
             q('A layer has fossil mangrove roots. It was once…', ['a muddy shoreline', 'a mountain top', 'a deep ocean'], 0, 'Mangroves grow on muddy coasts.'),
             q('A layer has sand dollars. It was once…', ['a snowy field', 'a volcano', 'a shallow sandy sea'], 2, 'Sand dollars live on shallow sandy sea floors.')] },
      { title: 'Game level', learn: 'At the Valley of the Whales, the cliff is a history book. Read it from the bottom up: older at the bottom, younger at the top, with fossils as clues to each place.', visual: { k: 'layers', labels: ['Desert today', 'Shoreline', 'Shallow sea', 'Deep sea'] },
        qs: [q('In rock layers that haven\u2019t been disturbed, where are the oldest fossils?', ['In the bottom layers', 'In the top layer', 'Anywhere at all'], 0, 'The deepest layers formed first.'),
             q('Which fossil tells you a layer was once a muddy shoreline?', ['Shark teeth', 'Mangrove roots', 'Sand dollars'], 1, 'Mangroves grow along muddy shores.'),
             q('Whale bones lie in a desert today. What was the desert long ago?', ['A sea', 'A city', 'A mountain'], 0, 'Whales lived in the sea that once covered it.')] },
    ],
  },
  {
    id: 's-whales', subject: 'Science', title: 'Whale evolution', blurb: 'Adaptations, change over time, and whales that had legs',
    steps: [
      { title: 'Adaptations', visual: { k: 'table', head: ['Body part', 'How it helps a whale'], rows: [['Flippers', 'Steer and swim'], ['Blowhole on top of the head', 'Breathe without lifting its head'], ['Thick blubber', 'Stay warm in cold water']] }, learn: 'An adaptation is a body part or behavior that helps an animal survive where it lives. Flippers help whales swim, and a blowhole lets them breathe at the surface.',
        qs: [q('What is an adaptation?', ['A body part that helps an animal survive', 'A kind of rock', 'A type of weather'], 0, 'Adaptations help animals live in their home.'),
             q('Why do whales have a blowhole on top of their head?', ['To eat', 'To breathe at the surface easily', 'To hear'], 1, 'They can breathe without lifting their whole head out of the water.'),
             q('Which is an adaptation for swimming?', ['Fur boots', 'Long claws for digging', 'Flippers'], 2, 'Flippers push through the water.')] },
      { title: 'Change over time', learn: 'Over millions of years, living things slowly change. Fossils from different ages let us see those changes step by step, like frames in a flip book.', visual: { k: 'steps', items: ['Pakicetus: walked on land', 'Ambulocetus: walked and swam', 'Basilosaurus: tiny back legs', 'Whales today: no back legs'] },
        qs: [q('How fast do animals change over time?', ['Very slowly, over millions of years', 'In one day', 'In one year'], 0, 'These changes take a very long time.'),
             q('How do scientists see how animals changed?', ['By guessing', 'By comparing fossils from different ages', 'By asking whales'], 1, 'Fossils from older and younger rocks show the changes.'),
             q('Which came first?', ['Whales today', 'Basilosaurus', 'Pakicetus'], 2, 'Pakicetus is the oldest of these, about 50 million years ago.')] },
      { title: 'Whales had legs', visual: { k: 'pics', items: [{ src: 'whale-timeline', label: 'Back legs shrink over time' }], note: 'The numbers are millions of years ago: 50, 47, 40, now.' }, learn: 'The ancestors of whales walked on land on four legs. Over time their back legs shrank and their nostrils moved up the head to become a blowhole.',
        qs: [q('The earliest whale ancestors lived…', ['on land', 'in trees', 'in the deep ocean only'], 0, 'They were four-legged land animals.'),
             q('What happened to whales\u2019 back legs over time?', ['They got longer', 'They shrank and disappeared', 'They became wings'], 1, 'Legs weren\u2019t needed for swimming, so they slowly shrank.'),
             q('A whale\u2019s blowhole started out as…', ['an ear', 'a mouth', 'nostrils on its nose'], 2, 'The nostrils slowly moved up to the top of the head.')] },
      { title: 'Game level', visual: { k: 'pics', items: [{ src: 'whale-measurements', label: 'Basilosaurus: 18 m long, back leg only 0.5 m' }], note: 'Big back legs = an older whale. Tiny legs = closer to today.' }, learn: 'At the Valley of the Whales you met Basilosaurus, about 18 m long and 40 million years old. On the timeline, the bigger a whale\u2019s back legs, the longer ago it lived.',
        qs: [q('What surprising feature did the early whale Basilosaurus have?', ['Wings', 'Tiny back legs', 'A shell'], 1, 'Basilosaurus still had small back legs, left over from land ancestors.'),
             q('On the whale timeline, which whale lived longest ago?', ['The one with the biggest back legs', 'The one with no legs', 'The biggest one'], 0, 'Older whales had bigger legs.'),
             q('Why are whale fossils found in the Egyptian desert?', ['Whales walked there', 'People carried them there', 'The desert was once a sea'], 2, 'A shallow sea covered the area 40 million years ago.')] },
    ],
  },
  {
    id: 's-forces', subject: 'Science', title: 'Science in ancient Egypt', blurb: 'Ramps, magnets, what fire needs, and why salt stops rotting',
    steps: [
      { title: 'Pushes, pulls and ramps', visual: { k: 'ramp' }, learn: 'A force is a push or a pull. A ramp is a simple machine: pushing a heavy block up a long, gentle ramp takes less force than lifting it straight up.',
        qs: [q('A force is…', ['a push or a pull', 'a kind of stone', 'a color'], 0, 'Every push or pull is a force.'),
             q('Which ramp makes a heavy block easier to move up?', ['A short, steep ramp', 'A long, gentle ramp', 'No ramp at all'], 1, 'A gentle ramp spreads the work over a longer distance.'),
             q('A ramp is a kind of…', ['animal', 'food', 'simple machine'], 2, 'Ramps, levers and wheels are simple machines.')] },
      { title: 'Magnets and compasses', visual: { k: 'pics', items: [{ src: 'explorer-compass', label: 'The needle is a tiny magnet' }], note: 'Earth is like a giant magnet, so the needle always points north (N).' }, learn: 'A compass needle is a tiny magnet. Earth acts like a giant magnet, so the needle lines up and points north.',
        qs: [q('A compass needle is a…', ['magnet', 'piece of wood', 'feather'], 0, 'The needle is magnetized.'),
             q('Why does a compass point north?', ['The wind pushes it', 'It lines up with Earth\u2019s magnetism', 'The Sun pulls it'], 1, 'Earth\u2019s magnetic field turns the magnet.'),
             q('Which would a magnet pick up?', ['A wooden spoon', 'A paper map', 'An iron nail'], 2, 'Magnets attract iron.')] },
      { title: 'What fire needs', visual: { k: 'triangle', sides: ['Fuel', 'Heat', 'Oxygen'], center: 'FIRE', note: 'Take away any one side and the fire goes out.' }, learn: 'A fire needs three things: fuel to burn, heat, and oxygen from the air. Take one away and the fire goes out.',
        qs: [q('Which gas from the air does a flame need?', ['Oxygen', 'Smoke', 'Steam'], 0, 'Flames use oxygen from the air.'),
             q('Putting a lid on a candle jar makes it go out. Why?', ['The lid is cold', 'The flame uses up the oxygen', 'The candle gets wet'], 1, 'Without fresh air, the oxygen runs out.'),
             q('Which is not one of the three things a fire needs?', ['Fuel', 'Heat', 'Water'], 2, 'Water puts fires out.')] },
      { title: 'Game level', visual: { k: 'table', head: ['What happened', 'Why'], rows: [['Natron salt stopped a body rotting', 'Salt dries it out, and germs need water to grow'], ['A torch went out deep in the tomb', 'Fire needs oxygen, and the air ran low']] }, learn: 'In the tomb, Egyptians dried bodies with natron salt, because germs that cause rotting need water to grow. And deep in the tomb, a torch can run out of oxygen.',
        qs: [q('Mummies were dried with natron salt. Why does that stop rotting?', ['Germs need water to grow', 'Salt is shiny', 'Salt smells nice'], 0, 'Salt pulls out the water, so germs can\u2019t grow.'),
             q('Deep in the tomb, a torch flame goes out. Why?', ['Ghosts blow it out', 'The flame runs out of oxygen', 'The walls are too cold'], 1, 'Little fresh air reaches deep inside.'),
             q('Why does a compass needle point north?', ['The Sun pulls it', 'The wind pushes it', 'It lines up with Earth\u2019s magnetic field'], 2, 'The needle is a magnet.')] },
    ],
  },
  // ================= HISTORY =================
  {
    id: 'h-writing', subject: 'History', title: 'Writing and hieroglyphs', blurb: 'Why writing mattered, reading hieroglyphs, cartouches and papyrus',
    steps: [
      { title: 'Why people write', visual: { k: 'pics', items: [{ src: 'papyrus-scroll', label: 'A scribe\u2019s record on papyrus' }], note: 'Writing kept track of taxes, trade and laws.' }, learn: 'Writing lets people remember things exactly: who paid taxes, what was traded, and the laws of the land. In Egypt, scribes were trained for years to read and write.',
        qs: [q('Why did a big kingdom like Egypt need writing?', ['To keep records of taxes and trade', 'To make pictures for fun only', 'To talk to animals'], 0, 'Written records helped run the kingdom.'),
             q('An Egyptian who read and wrote for a job was a…', ['farmer', 'scribe', 'sailor'], 1, 'Scribes kept the records.'),
             q('Why is writing better than just remembering?', ['It is faster to forget', 'It needs no tools', 'It keeps information exactly, for a long time'], 2, 'Memories fade; writing lasts.')] },
      { title: 'Hieroglyphs', visual: { k: 'pics', items: [{ src: 'hieroglyphic-tablet', label: 'Read toward the faces of the people and animals' }], note: 'Pictures stand for sounds and ideas.' }, learn: 'Hieroglyphs are pictures that stand for sounds and ideas. They can be written left to right or right to left: you read toward the faces of the people and animals.',
        qs: [q('Hieroglyphs are…', ['pictures that stand for sounds and ideas', 'numbers only', 'a kind of paint'], 0, 'Each picture can stand for a sound or an idea.'),
             q('How do you know which way to read hieroglyphs?', ['Always left to right', 'Read toward the faces of people and animals', 'Start at the bottom'], 1, 'The faces look toward the start of the line.'),
             q('Can hieroglyphs be written right to left?', ['No, never', 'Only on Tuesdays', 'Yes'], 2, 'They can go either way, or even top to bottom.')] },
      { title: 'Cartouches', visual: { k: 'cartouche' }, learn: 'A cartouche is an oval drawn around a royal name, to protect it. Ramesses\u2019s name starts with the sign for the sun god Ra, put first out of respect.',
        qs: [q('A cartouche is an oval drawn around…', ['a map of the Nile', 'a royal name', 'a recipe'], 1, 'Only royal names went inside a cartouche.'),
             q('In Ramesses\u2019s name, which comes first out of respect?', ['The god\u2019s name, Ra', 'The word king', 'His birthday'], 0, 'The god\u2019s name was honored by going first.'),
             q('Why was the oval drawn around the name?', ['To make it smaller', 'To hide it', 'To protect it'], 2, 'The loop of rope was a sign of protection.')] },
      { title: 'Game level', visual: { k: 'pics', items: [{ src: 'papyrus-reeds', label: 'Papyrus reeds by the Nile' }, { src: 'papyrus-scroll', label: 'Papyrus paper' }], arrows: true, note: 'The reeds were cut, flattened and pressed into paper.' }, learn: 'Scribes wrote on papyrus, a paper made from reeds that grew along the Nile. In the market and the tomb you read hieroglyphs and wrote a royal name.',
        qs: [q('Papyrus paper was made from…', ['tree bark', 'Nile river reeds', 'animal skin'], 1, 'Papyrus reeds were sliced, pressed and dried into sheets.'),
             q('A cartouche is an oval drawn around…', ['a royal name', 'a recipe', 'a map'], 0, 'It protects a king or queen\u2019s name.'),
             q('How do you know which way to read hieroglyphs?', ['Always left to right', 'Start at the bottom', 'Read toward the faces of people and animals'], 2, 'Faces point to where the line begins.')] },
    ],
  },
  {
    id: 'h-trade', subject: 'History', title: 'Trade and daily life', blurb: 'Swapping goods, deben weights, and jobs in ancient Egypt',
    steps: [
      { title: 'Trading', visual: { k: 'swap', a: ['Baker', 'has bread, needs sandals'], b: ['Sandal maker', 'has sandals, needs bread'] }, learn: 'Long ago there were no coins in Egypt. People traded: they swapped things they had for things they needed, like bread for sandals.',
        qs: [q('Trading means…', ['swapping goods', 'stealing', 'throwing things away'], 0, 'People swapped what they had for what they needed.'),
             q('A farmer has extra wheat and needs a pot. What can she do?', ['Throw the wheat away', 'Trade wheat with a potter', 'Wait for coins to be invented'], 1, 'She swaps her wheat for a pot.'),
             q('Did people in ancient Egypt use paper money?', ['Yes, lots', 'Only kings did', 'No'], 2, 'They traded goods and used weights to value them.')] },
      { title: 'Deben weights', visual: { k: 'scale', left: 'Jar of honey', right: '3 deben', note: 'The pans are level, so the honey is worth 3 deben.' }, learn: 'To make trading fair, Egyptians valued goods in deben, a weight of copper. A merchant weighed goods on a balance scale against deben weights.',
        qs: [q('Egyptian merchants valued goods against copper weights called…', ['dollars', 'deben', 'cubits'], 1, 'A deben was a set weight of copper.'),
             q('What tool did merchants use to compare weights?', ['A balance scale', 'A compass', 'A ruler'], 0, 'The scale balanced goods against deben weights.'),
             q('Why were deben weights useful?', ['They were pretty', 'They were light', 'They made trades fair'], 2, 'Everyone agreed what a deben was worth.')] },
      { title: 'Jobs in Egypt', visual: { k: 'table', head: ['Job', 'What they did'], rows: [['Farmer', 'Grew wheat and barley (most people)'], ['Scribe', 'Read, wrote and kept records'], ['Merchant', 'Traded goods in the market'], ['Stone worker', 'Cut blocks for temples and tombs']] }, learn: 'Most Egyptians were farmers. Others were merchants, scribes, boat builders, bakers, priests and stone workers. Each job helped the kingdom run.',
        qs: [q('What job did most Egyptians have?', ['Farmer', 'Pharaoh', 'Scribe'], 0, 'Most people farmed the land by the Nile.'),
             q('A person who sold goods at the market was a…', ['priest', 'merchant', 'sailor'], 1, 'Merchants traded goods.'),
             q('Who kept written records?', ['Bakers', 'Farmers', 'Scribes'], 2, 'Scribes could read and write.')] },
      { title: 'Game level', visual: { k: 'scale', left: 'Bowl of dates', right: '2 deben', note: 'Level pans mean a fair trade: the dates cost 2 deben.' }, learn: 'In the market, Nefer weighs goods against deben, and Ahmose the scribe keeps the records. Comparing trade then and now helps you understand both.',
        qs: [q('Egyptian merchants weighed goods against copper weights called…', ['cubits', 'dollars', 'deben'], 2, 'Deben were the copper weights.'),
             q('How is paying with deben different from paying with money today?', ['Goods were weighed against copper', 'It used credit cards', 'It used paper bills'], 0, 'Value was measured by weight, not printed money.'),
             q('Who kept the market\u2019s records?', ['The pharaoh', 'A scribe', 'A sailor'], 1, 'Scribes wrote down trades and taxes.')] },
    ],
  },
  {
    id: 'h-nile', subject: 'History', title: 'The Nile and farming', blurb: 'The yearly flood, measuring it, watering fields and boats',
    steps: [
      { title: 'A river in the desert', visual: { k: 'nile' }, learn: 'Egypt is mostly desert, but the Nile River runs through it. Almost everyone lived along its banks, where there was water for drinking, farming and travel.',
        qs: [q('Where did most Egyptians live?', ['Along the Nile River', 'In the middle of the desert', 'On mountains'], 0, 'The river gave them water and good soil.'),
             q('Egypt is mostly…', ['forest', 'desert', 'ice'], 1, 'Without the Nile, it would be almost all desert.'),
             q('Which was the Nile used for?', ['Only swimming', 'Nothing', 'Water, farming and travel'], 2, 'It was Egypt\u2019s lifeline.')] },
      { title: 'The yearly flood', visual: { k: 'steps', items: ['Summer: the river floods the fields', 'The water goes down', 'Rich, dark mud is left behind', 'Farmers plant crops in the mud'] }, learn: 'Every summer the Nile flooded. When the water went down, it left rich, dark mud on the fields. Farmers planted their crops in this mud.',
        qs: [q('What did the flood leave on the fields?', ['Rich, dark mud', 'Sand', 'Salt'], 0, 'The mud was full of nutrients for crops.'),
             q('When did the Nile flood?', ['Every winter', 'Every summer', 'Every hundred years'], 1, 'The flood came each summer.'),
             q('Why was the flood good for farmers?', ['It washed away the crops', 'It brought fish to the fields only', 'It made the soil good for crops'], 2, 'The new mud fed the crops.')] },
      { title: 'Tools for water', visual: { k: 'pics', items: [{ src: 'nilometer', label: 'Nilometer: measured the flood in cubits' }, { src: 'shaduf', label: 'Shaduf: lifted water to the fields' }] }, learn: 'A nilometer measured how high the flood rose, in cubits. A shaduf, a pole with a bucket and a weight, lifted river water to the fields.',
        qs: [q('What did a nilometer measure?', ['How high the Nile rose', 'The time at night', 'How heavy fish were'], 0, 'Steps or marks showed the flood\u2019s height.'),
             q('What was a shaduf used for?', ['Grinding wheat', 'Lifting river water to fields', 'Steering boats'], 1, 'It swung water up from the river.'),
             q('The flood was measured in…', ['meters', 'miles', 'cubits'], 2, 'A cubit was about the length of a forearm.')] },
      { title: 'Game level', visual: { k: 'nile', travel: true }, learn: 'On the Nile River Voyage, boats floated north with the current and sailed south with the north wind. A flood that was too low meant hunger; too high meant damage.',
        qs: [q('What would happen in a year when the flood was too low?', ['Not enough crops: hunger', 'Too many fish', 'Nothing changes'], 0, 'Less mud and water meant poor harvests.'),
             q('What was a nilometer used for?', ['Catching fish', 'Measuring how high the Nile rose', 'Telling the time'], 1, 'It measured the flood.'),
             q('What did farmers use a shaduf for?', ['Steering boats', 'Grinding wheat', 'Lifting river water to their fields'], 2, 'A bucket, a pole and a counterweight.')] },
    ],
  },
  {
    id: 'h-pyramids', subject: 'History', title: 'Pyramids and pharaohs', blurb: 'Who pharaohs were, who built the pyramids, and how',
    steps: [
      { title: 'Pharaohs', visual: { k: 'pics', items: [{ src: 'pharaoh-statue', label: 'A pharaoh: the king or queen of Egypt' }], note: 'People believed the pharaoh linked them with the gods.' }, learn: 'A pharaoh was the king or queen of Egypt. Egyptians believed the pharaoh was a link between the people and the gods.',
        qs: [q('A pharaoh was…', ['the ruler of Egypt', 'a kind of boat', 'a farmer'], 0, 'Pharaohs ruled Egypt.'),
             q('Egyptians believed the pharaoh connected people with…', ['the sea', 'the gods', 'other countries only'], 1, 'The pharaoh was seen as close to the gods.'),
             q('Could a pharaoh be a woman?', ['No, never', 'Only in stories', 'Yes, a few were'], 2, 'Hatshepsut is a famous female pharaoh.')] },
      { title: 'Why pyramids?', visual: { k: 'pyramid' }, learn: 'The Great Pyramid of Giza was built as a tomb for the pharaoh Khufu, about 4,500 years ago. Its sides face almost exactly north, south, east and west.',
        qs: [q('The Great Pyramid was built as a…', ['tomb for a pharaoh', 'market', 'house for farmers'], 0, 'It was Khufu\u2019s tomb.'),
             q('About how old is the Great Pyramid?', ['45 years', '4,500 years', '45 million years'], 1, 'It was built about 4,500 years ago.'),
             q('Which way do the pyramid\u2019s sides face?', ['Randomly', 'All toward the river', 'North, south, east and west'], 2, 'They line up almost perfectly with the directions.')] },
      { title: 'Building it', visual: { k: 'pics', items: [{ src: 'limestone-block', label: 'About 2.3 million blocks' }, { src: 'copper-chisel', label: 'Copper tools to shape them' }], note: 'Teams dragged blocks on sledges and pulled them up ramps.' }, learn: 'Organized teams of paid workers built the pyramid from about 2.3 million stone blocks. They dragged blocks on sledges and pulled them up ramps.',
        qs: [q('Who built the Great Pyramid?', ['Organized teams of paid workers', 'One pharaoh by himself', 'Robots'], 0, 'Skilled workers were paid in food and goods.'),
             q('How did workers get blocks higher up?', ['Cranes with motors', 'Ramps', 'Helicopters'], 1, 'Ramps were a simple machine for lifting.'),
             q('About how many blocks are in the Great Pyramid?', ['230', '23,000', '2.3 million'], 2, 'About 2.3 million blocks.')] },
      { title: 'Game level', visual: { k: 'pics', items: [{ src: 'pyramidion', label: 'A shining capstone sat on the very top' }], note: 'When it was new, smooth white limestone covered every side.' }, learn: 'At Giza, Senenmut the builder explained how the pyramid was made. When it was new, it was covered in smooth, shining white limestone.',
        qs: [q('Who built the Great Pyramid?', ['Robots', 'Organized teams of paid workers', 'One pharaoh by himself'], 1, 'Teams of workers, organized into crews.'),
             q('When it was new, the Great Pyramid was covered in…', ['shining white limestone', 'bright red paint', 'grass'], 0, 'The smooth casing stones shone in the sun.'),
             q('Why does a long, gentle ramp make a heavy block easier to move?', ['It is shorter', 'It is made of gold', 'You push with less force over a longer distance'], 2, 'That is how a ramp works.')] },
    ],
  },
  {
    id: 'h-afterlife', subject: 'History', title: 'Beliefs and the afterlife', blurb: 'Mummies, tombs, and what Egyptians believed',
    steps: [
      { title: 'Life after death', visual: { k: 'pics', items: [{ src: 'offering-table', label: 'Food left for the ka (the spirit)' }, { src: 'ankh', label: 'The ankh: a sign of life' }] }, learn: 'Ancient Egyptians believed in an afterlife, a life after death. They thought a person\u2019s spirit, the ka, needed their body and their belongings to live on.',
        qs: [q('What did Egyptians believe happened after death?', ['A new life in the afterlife', 'Nothing at all', 'They turned into birds'], 0, 'They believed in the afterlife.'),
             q('The Egyptian word for a person\u2019s spirit is…', ['the deben', 'the ka', 'the shaduf'], 1, 'The ka was the life force.'),
             q('Why did they keep the body safe?', ['To scare robbers', 'For a museum', 'The spirit needed it in the afterlife'], 2, 'The ka returned to the body.')] },
      { title: 'Mummies', visual: { k: 'pics', items: [{ src: 'canopic-jars', label: 'Canopic jars held the organs' }, { src: 'cat-mummy', label: 'Dried with salt, wrapped in linen' }] }, learn: 'To keep a body from rotting, priests dried it with natron salt, then wrapped it in linen. Organs were kept in canopic jars.',
        qs: [q('What did priests use to dry a body?', ['Natron salt', 'Sugar', 'Sand only'], 0, 'Natron pulls out water.'),
             q('What were canopic jars for?', ['Holding water', 'Holding the organs', 'Cooking'], 1, 'Each jar held an organ.'),
             q('What were mummies wrapped in?', ['Paper', 'Leather', 'Linen cloth'], 2, 'Long strips of linen.')] },
      { title: 'Tombs', visual: { k: 'pics', items: [{ src: 'ushabti', label: 'Ushabti: worker for the afterlife' }, { src: 'golden-scarab', label: 'Scarab: a lucky charm' }, { src: 'treasure-chest', label: 'Furniture and jewelry' }] }, learn: 'Tombs were filled with things for the afterlife: food, furniture, jewelry and ushabti figures, little statues meant to do work for the person. Scarab amulets stood for rebirth.',
        qs: [q('Why did Egyptians leave food in tombs?', ['To feed the spirit in the afterlife', 'For the workers\u2019 lunch', 'To attract animals'], 0, 'The ka needed food.'),
             q('What were ushabti figures for?', ['Toys', 'To do work for the person in the afterlife', 'To scare robbers'], 1, 'They were magical helpers.'),
             q('The scarab beetle stood for…', ['war', 'rain', 'rebirth and the rising Sun'], 2, 'The scarab was linked to the sun god Khepri.')] },
      { title: 'Game level', visual: { k: 'pics', items: [{ src: 'sarcophagus', label: 'Later pharaohs: hidden tombs in a valley' }], note: 'Pyramids were easy for tomb robbers to find.' }, learn: 'In the Pharaoh\u2019s Tomb, Meritamun showed you a royal burial. Later pharaohs were buried in hidden tombs, because pyramids were easy targets for tomb robbers.',
        qs: [q('Why did later pharaohs stop building pyramids?', ['Pyramids were easy targets for tomb robbers', 'They ran out of sand', 'Pyramids were too small'], 0, 'Hidden tombs in the Valley of the Kings were safer.'),
             q('Why did Egyptians leave food in tombs?', ['For the workers\u2019 lunch', 'To feed the spirit (ka) in the afterlife', 'To attract animals'], 1, 'The ka needed food to live on.'),
             q('In ancient Egypt, the scarab beetle stood for…', ['war', 'rain', 'rebirth and the rising Sun'], 2, 'A symbol of new life each morning.')] },
    ],
  },
];

export const SKILL = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<string, SkillPath>;
export const PASS = 2; // right answers out of 3 to unlock the next step

/**
 * Which skill a game question practices, from its subject and words (used for the teacher's
 * "skills to work on"). Detective questions (the mystery) have no practice path.
 */
export function skillOf(subject: string | null | undefined, item: string, text?: string | null): string | null {
  const t = `${item} ${text ?? ''}`.toLowerCase();
  if (subject === 'Math') {
    if (/∩|numeral|tens|hundreds|scribe write|egyptian number|heel bone/.test(t)) return 'm-numerals';
    if (/perimeter|around|pyramid.*side|square base|sides of/.test(t)) return 'm-perimeter';
    if (/÷|times longer|times as|half|share|each boat|divide|crocodile/.test(t)) return 'm-divide';
    if (/\bcm\b|centimet|\bm east|metre|meter|liter|litre|\bkm\b|scale bar|measure|tape|grid|whales:measure|camp:measure/.test(t)) return 'm-measure';
    if (/−| - \d|take away|\bleft\b|fewer|how many more|shorter|difference|spent|count back/.test(t)) return 'm-subtract';
    if (/ \+ |\badd|in all|altogether|total|plus|count on/.test(t)) return 'm-add';
    return 'm-multiply';
  }
  if (subject === 'Science') {
    if (/layer|cliff|oldest|youngest|deeper|shoreline|mangrove|sand dollar/.test(t)) return 's-layers';
    if (/whale|basilosaurus|pakicetus|legs|blowhole|timeline|evolv/.test(t)) return 's-whales';
    if (/compass|magnet|ramp|force|oxygen|flame|torch|natron|germ|rot|candle/.test(t)) return 's-forces';
    return 's-fossils';
  }
  if (subject === 'History') {
    if (/mumm|tomb|afterlife|canopic|\bka\b|ushabti|scarab|anubis|burial|natron|cartouche:tomb|sarcophag/.test(t)) return 'h-afterlife';
    if (/pyramid|block|limestone|khufu|giza|pharaoh|builder|senenmut/.test(t)) return 'h-pyramids';
    if (/nile|flood|nilometer|shaduf|boat|farm|crop|river|cubit/.test(t)) return 'h-nile';
    if (/deben|trade|market|merchant|buy|sell|scale|price/.test(t)) return 'h-trade';
    return 'h-writing';
  }
  return null;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** The spoken caption for each frame of a demo, in order. */
export function demoCaptions(d: Demo): string[] {
  switch (d.k) {
    case 'groups': {
      const out = [`We have ${d.groups} baskets. We put ${d.each} dates in each basket.`];
      for (let i = 1; i <= d.groups; i++) out.push(`Basket ${i}: ${d.each} ${i === 1 ? 'dates' : 'more'}. That makes ${i * d.each}.`);
      out.push(`${d.groups} groups of ${d.each} is ${d.groups * d.each}. So ${d.groups} × ${d.each} = ${d.groups * d.each}.`);
      return out;
    }
    case 'array': {
      const out = [`Let's build ${d.rows} rows, with ${d.cols} in each row.`];
      for (let i = 1; i <= d.rows; i++) out.push(`Row ${i}. ${i} × ${d.cols} = ${i * d.cols}.`);
      out.push(`${d.rows} rows of ${d.cols} make ${d.rows * d.cols}. Turn it sideways and it is still ${d.rows * d.cols}!`);
      return out;
    }
    case 'line': {
      const out = [`Start at ${d.start}.`];
      for (let i = 1; i <= d.hops; i++) out.push(`Hop ${d.hop > 0 ? 'forward' : 'back'} ${Math.abs(d.hop)}: ${d.start + i * d.hop}.`);
      out.push(d.end);
      return out;
    }
    case 'share': {
      const each = d.total / d.groups;
      const out = [`We have ${d.total} coins to share between ${d.groups} baskets, fairly.`];
      for (let i = 1; i <= each; i++) out.push(`Round ${i}: one coin into each basket. ${plural(d.total - i * d.groups, 'coin')} left.`);
      out.push(`Each basket has ${each}. So ${d.total} ÷ ${d.groups} = ${each}.`);
      return out;
    }
    case 'chunk': {
      const n = d.total / d.size;
      const out = [`How many groups of ${d.size} can we make from ${d.total}?`];
      for (let i = 1; i <= n; i++) out.push(`Take away a group of ${d.size}. That's ${plural(i, 'group')}, and ${d.total - i * d.size} left.`);
      out.push(`We made ${n} groups. So ${d.total} ÷ ${d.size} = ${n}, because ${n} × ${d.size} = ${d.total}.`);
      return out;
    }
    case 'fit': {
      const n = d.big / d.small;
      const out = [`The long one is ${d.big} ${d.unit}. The short one is ${d.small} ${d.unit}.`];
      for (let i = 1; i <= n; i++) out.push(`Lay the short one down, ${plural(i, 'time')}. That reaches ${i * d.small} ${d.unit}.`);
      out.push(`The short one fits ${n} times. ${d.big} ÷ ${d.small} = ${n}, so the long one is ${n} times as long.`);
      return out;
    }
    case 'combine':
      return [`Here are ${d.a} scarabs, and here are ${d.b} more.`, 'Push the two groups together.', `Start at ${d.a} and count on ${d.b}: ${Array.from({ length: d.b }, (_, i) => d.a + i + 1).join(', ')}.`, `${d.a} + ${d.b} = ${d.a + d.b}.`];
    case 'takeaway':
      return [`We start with ${d.a} dates.`, `Take away ${d.b}: cross them out, one at a time.`, `Count what is left: ${d.a - d.b}.`, `So ${d.a} − ${d.b} = ${d.a - d.b}.`];
    case 'maketen': {
      const need = 10 - d.a, rest = d.b - need;
      return [`${d.a} + ${d.b}. Let's make a ten first.`, `${d.a} needs ${need} more to make 10. Move ${need} over from the ${d.b}.`, `Now we have 10, and ${rest} left over.`, `10 + ${rest} = ${d.a + d.b}. So ${d.a} + ${d.b} = ${d.a + d.b}.`];
    }
    case 'compare':
      return [`Here are ${d.a}, and here are ${d.b}. Which has more, and how many more?`, 'Match them up in pairs.', `${d.a - d.b} have no partner. That is the difference.`, `${d.a} − ${d.b} = ${d.a - d.b}. So there are ${d.a - d.b} more.`];
    case 'column': {
      const [at, ao, bt, bo] = [Math.floor(d.a / 10), d.a % 10, Math.floor(d.b / 10), d.b % 10];
      if (d.op === '+') {
        const ones = ao + bo, carry = ones >= 10 ? 1 : 0, tens = at + bt + carry;
        const out = ['Line up the numbers: tens under tens, ones under ones.', `Add the ones first: ${ao} + ${bo} = ${ones}.`];
        if (carry) out.push(`${ones} ones is 1 ten and ${ones - 10} ones. Write ${ones - 10}, and carry the 1 ten over to the tens.`);
        out.push(`Add the tens: ${at} + ${bt}${carry ? ' + 1' : ''} = ${tens}.`);
        out.push(`So ${d.a} + ${d.b} = ${d.a + d.b}.`);
        return out;
      }
      const borrow = ao < bo;
      const out = ['Line up the numbers: tens under tens, ones under ones.'];
      if (borrow) {
        out.push(`Start with the ones: ${ao} take away ${bo}? There are not enough ones.`);
        out.push(`Borrow: break 1 ten into 10 ones. Now there are ${at - 1} tens and ${ao + 10} ones.`);
        out.push(`Ones: ${ao + 10} − ${bo} = ${ao + 10 - bo}.`);
        out.push(`Tens: ${at - 1} − ${bt} = ${at - 1 - bt}.`);
      } else {
        out.push(`Ones: ${ao} − ${bo} = ${ao - bo}.`);
        out.push(`Tens: ${at} − ${bt} = ${at - bt}.`);
      }
      out.push(`So ${d.a} − ${d.b} = ${d.a - d.b}.`);
      return out;
    }
    case 'split': {
      const h = Math.floor(d.b / 100) * 100, r = d.b - h;
      return [`${d.a} × ${d.b} looks hard. Split ${d.b} into ${h} and ${r}.`, `${d.a} × ${h} = ${d.a * h}.`, `${d.a} × ${r} = ${d.a * r}.`, `Add the parts: ${d.a * h} + ${d.a * r} = ${d.a * d.b}. So ${d.a} × ${d.b} = ${d.a * d.b}.`];
    }
    case 'perimeter': {
      const sides = [d.w, d.h, d.w, d.h];
      const out = ['Let\u2019s walk all the way around the edge.'];
      let sum = 0;
      sides.forEach((v, i) => { sum += v; out.push(`Side ${i + 1}: ${v} ${d.unit}. ${i ? `Total so far: ${sum} ${d.unit}.` : ''}`.trim()); });
      out.push(d.w === d.h ? `The perimeter is ${sum} ${d.unit}. All 4 sides are the same, so it is also 4 × ${d.w} = ${sum}.` : `The perimeter is ${sum} ${d.unit}.`);
      return out;
    }
    case 'numerals': {
      const h = Math.floor(d.n / 100), t = Math.floor((d.n % 100) / 10), o = d.n % 10;
      const out = [`Let's write ${d.n} the Egyptian way.`];
      if (h) out.push(`${plural(h, 'hundred')}: draw ${h === 1 ? 'a coil of rope' : `${h} coils of rope`}.`);
      if (t) out.push(`${plural(t, 'ten')}: draw ${t === 1 ? 'a heel bone' : `${t} heel bones`}.`);
      if (o) out.push(`${plural(o, 'one')}: draw ${o === 1 ? 'a stroke' : `${o} strokes`}.`);
      out.push(`Count it up: ${[h ? h * 100 : 0, t ? t * 10 : 0, o].filter(Boolean).join(' + ')} = ${d.n}.`);
      return out;
    }
    case 'ruler': {
      const whole = Math.floor(d.m), half = d.m - whole >= 0.5;
      const out = [`How many centimeters is ${d.m} ${d.m === 1 ? 'meter' : 'meters'}? Each little space on the ruler is 10 centimeters.`];
      out.push('Count by tens: 10, 20, 30, 40, 50, 60, 70, 80, 90, 100. 10 spaces make 1 meter.');
      for (let i = 2; i <= whole; i++) out.push(`Meter ${i}: ${i * 100} centimeters.`);
      if (half) out.push(`Half a meter more: 50 centimeters. Total ${Math.round(d.m * 100)}.`);
      out.push(`So ${d.m} m = ${Math.round(d.m * 100)} cm.`);
      return out;
    }
  }
}
