/**
 * Practice missions a teacher can send a student who is struggling with a skill.
 * Each path climbs from the very basics (step 1) to the level of the game's own questions (step 4).
 * A step = a short voiced lesson with a drawn picture, then 3 questions; 2 of 3 right unlocks the next step.
 */
export type Subject = 'Math' | 'Science' | 'History';

/** Pictures the practice panel draws (no image files needed). */
export type Visual =
  | { k: 'groups'; groups: number; each: number }
  | { k: 'array'; rows: number; cols: number }
  | { k: 'share'; total: number; groups: number }
  | { k: 'bars'; a: [string, number]; b: [string, number] }
  | { k: 'ruler'; m: number }
  | { k: 'rect'; w: string; h: string; square?: boolean }
  | { k: 'blocks'; hundreds?: number; tens: number; ones: number }
  | { k: 'numerals'; n: number; legend?: boolean }
  | { k: 'layers'; labels: string[] }
  | { k: 'steps'; items: string[] };

export interface PracticeQ { q: string; options: [string, string, string]; answer: 0 | 1 | 2; why: string }
export interface PracticeStep { title: string; learn: string; visual?: Visual; qs: [PracticeQ, PracticeQ, PracticeQ] }
export interface SkillPath { id: string; subject: Subject; title: string; blurb: string; steps: [PracticeStep, PracticeStep, PracticeStep, PracticeStep] }

const q = (text: string, options: [string, string, string], answer: 0 | 1 | 2, why: string): PracticeQ => ({ q: text, options, answer, why });

export const SKILLS: SkillPath[] = [
  // ================= MATH =================
  {
    id: 'm-multiply', subject: 'Math', title: 'Multiplication', blurb: 'Equal groups, arrays, times facts and word problems',
    steps: [
      { title: 'Equal groups', learn: 'Multiplying means adding equal groups. 3 baskets with 4 dates in each is 4 + 4 + 4, which makes 12. We write it 3 × 4 = 12.', visual: { k: 'groups', groups: 3, each: 4 },
        qs: [q('2 baskets have 5 dates in each. How many dates?', ['7', '10', '12'], 1, '5 + 5 = 10, so 2 × 5 = 10.'),
             q('Which adds up 4 groups of 2 scarabs?', ['2 + 2 + 2 + 2', '4 + 2', '4 + 4 + 4'], 0, '4 groups of 2 means adding 2 four times.'),
             q('3 groups of 3 beads. How many beads?', ['6', '12', '9'], 2, '3 + 3 + 3 = 9, so 3 × 3 = 9.')] },
      { title: 'Arrays', learn: 'Things in rows and columns make an array. 3 rows of 5 trilobites is 3 × 5 = 15. Turn it sideways and it is 5 × 3: still 15!', visual: { k: 'array', rows: 3, cols: 5 },
        qs: [q('2 rows of 6 jars. How many jars?', ['8', '12', '14'], 1, '6 + 6 = 12, so 2 × 6 = 12.'),
             q('An array has 4 rows of 3. Which array has the same number?', ['3 rows of 4', '4 rows of 4', '3 rows of 3'], 0, 'Turning an array doesn\u2019t change how many: 4 × 3 = 3 × 4 = 12.'),
             q('5 rows of 2 stones. How many stones?', ['7', '12', '10'], 2, 'Count by 2s five times: 2, 4, 6, 8, 10.')] },
      { title: 'Times facts', learn: 'Skip-counting finds a times fact fast. For 4 × 5, count by 5s four times: 5, 10, 15, 20. So 4 × 5 = 20.', visual: { k: 'groups', groups: 4, each: 5 },
        qs: [q('4 × 5 = ?', ['9', '20', '25'], 1, 'Count by 5s four times: 5, 10, 15, 20.'),
             q('3 × 6 = ?', ['18', '16', '9'], 0, 'Count by 6s three times: 6, 12, 18.'),
             q('2 × 8 = ?', ['10', '14', '16'], 2, 'Double 8 is 16.')] },
      { title: 'Game level', learn: 'Word problems hide multiplication. Look for words like each, every or per. Find how many groups and how many in each group, then multiply.',
        qs: [q('Amira\u2019s display has 4 shelves with 5 trilobites on each. How many trilobites?', ['20', '9', '45'], 0, '4 groups of 5: 4 × 5 = 20.'),
             q('Nefer sells dates for 2 deben a basket. How much for 3 baskets?', ['5', '8', '6'], 2, '3 baskets × 2 deben = 6 deben.'),
             q('The Nile rises 2 cubits a week for 4 weeks. How many cubits in all?', ['8', '6', '10'], 0, '4 weeks × 2 cubits = 8 cubits.')] },
    ],
  },
  {
    id: 'm-divide', subject: 'Math', title: 'Division and comparing', blurb: 'Sharing, division facts, halves and "how many times longer"',
    steps: [
      { title: 'Sharing equally', learn: 'Dividing means sharing equally. 12 coins shared by 3 explorers gives each one 4 coins. We write it 12 ÷ 3 = 4.', visual: { k: 'share', total: 12, groups: 3 },
        qs: [q('8 dates shared by 2 friends. How many each?', ['4', '6', '10'], 0, 'Share 8 into 2 equal groups: 4 each.'),
             q('10 beads go into 5 bags, the same in each. How many in a bag?', ['5', '2', '15'], 1, '10 ÷ 5 = 2, because 5 × 2 = 10.'),
             q('9 stones make 3 equal piles. How many in each pile?', ['6', '12', '3'], 2, '9 ÷ 3 = 3, because 3 × 3 = 9.')] },
      { title: 'Division undoes multiplication', learn: 'Division is multiplication backwards. Because 3 × 4 = 12, we know 12 ÷ 3 = 4 and 12 ÷ 4 = 3. Half of a number is the same as dividing by 2.', visual: { k: 'array', rows: 3, cols: 4 },
        qs: [q('5 × 4 = 20, so 20 ÷ 5 = ?', ['4', '15', '25'], 0, 'Division undoes multiplication: 20 ÷ 5 = 4.'),
             q('16 ÷ 4 = ?', ['12', '4', '8'], 1, '4 × 4 = 16, so 16 ÷ 4 = 4.'),
             q('What is half of 18?', ['9', '16', '8'], 0, 'Half means 18 ÷ 2 = 9.')] },
      { title: 'How many times longer?', learn: 'To find how many times longer one thing is, divide the big length by the small one. A 12 m boat next to a 3 m boat: 12 ÷ 3 = 4, so it is 4 times as long.', visual: { k: 'bars', a: ['12 m boat', 12], b: ['3 m boat', 3] },
        qs: [q('A 10 m rope and a 2 m rope. How many times longer is the big rope?', ['5', '8', '12'], 0, '10 ÷ 2 = 5 times longer.'),
             q('A 6 m crocodile and a 3 m crocodile. How many times longer is the big one?', ['3', '9', '2'], 2, '6 ÷ 3 = 2 times longer.'),
             q('A 20 cm bone and a 5 cm bone. How many times as long is the big bone?', ['15', '4', '25'], 1, '20 ÷ 5 = 4 times as long.')] },
      { title: 'Game level', learn: 'In the game, compare animals by dividing, and find halves by dividing by 2. Check your answer by multiplying back.', visual: { k: 'bars', a: ['Sarcosuchus 12 m', 12], b: ['Nile crocodile 4 m', 4] },
        qs: [q('Sarcosuchus was 12 m long. A Nile crocodile is 4 m. How many times longer was Sarcosuchus?', ['3', '8', '16'], 0, '12 ÷ 4 = 3. Check: 3 × 4 = 12.'),
             q('Basilosaurus was 18 m long. Half of it was the tail end. How long was the tail end?', ['6 m', '9 m', '16 m'], 1, 'Half of 18 is 18 ÷ 2 = 9 m.'),
             q('24 baskets are loaded equally onto 4 boats. How many baskets on each boat?', ['20', '28', '6'], 2, '24 ÷ 4 = 6. Check: 4 × 6 = 24.')] },
    ],
  },
  {
    id: 'm-measure', subject: 'Math', title: 'Measuring and units', blurb: 'Meters and centimeters, converting, half meters',
    steps: [
      { title: 'Meters and centimeters', learn: 'We measure length in units. A meter is about one big step. A centimeter is tiny, about as wide as your finger. 100 centimeters make 1 meter.', visual: { k: 'ruler', m: 1 },
        qs: [q('Which unit is best for measuring a whale?', ['centimeters', 'meters', 'grams'], 1, 'Whales are huge, so we use the big unit: meters. Grams measure weight, not length.'),
             q('How many centimeters make 1 meter?', ['100', '10', '1,000'], 0, '100 cm = 1 m.'),
             q('Which is longer?', ['1 meter', '50 centimeters', 'They are the same'], 0, '1 m is 100 cm, which is longer than 50 cm.')] },
      { title: 'Changing meters to centimeters', learn: 'To turn meters into centimeters, multiply by 100. So 3 m = 300 cm. To go back from centimeters to meters, divide by 100.', visual: { k: 'ruler', m: 3 },
        qs: [q('2 m = how many cm?', ['20', '200', '2,000'], 1, '2 × 100 = 200 cm.'),
             q('5 m = how many cm?', ['500', '50', '5,000'], 0, '5 × 100 = 500 cm.'),
             q('400 cm = how many m?', ['40', '4', '400'], 1, '400 ÷ 100 = 4 m.')] },
      { title: 'Half meters', learn: '2.5 m means 2 and a half meters. Half a meter is 50 cm. So 2.5 m is 200 cm plus 50 cm, which is 250 cm.', visual: { k: 'ruler', m: 2.5 },
        qs: [q('Half a meter is how many centimeters?', ['5', '50', '25'], 1, 'Half of 100 cm is 50 cm.'),
             q('1.5 m = how many cm?', ['150', '15', '105'], 0, '1 m = 100 cm, plus half a meter = 50 cm: 150 cm.'),
             q('3.5 m = how many cm?', ['305', '35', '350'], 2, '300 cm + 50 cm = 350 cm.')] },
      { title: 'Game level', learn: 'On the dig grid each square is 1 meter. Count the squares, then change the units if the question asks for centimeters. Read the units in every question!',
        qs: [q('A fossil is 2.5 m east of the stake. How many centimeters is that?', ['25', '250', '205'], 1, '2.5 m = 200 cm + 50 cm = 250 cm.'),
             q('An explorer drinks 4 liters of water a day. How many liters for 3 days?', ['12', '7', '43'], 0, '3 days × 4 liters = 12 liters.'),
             q('On the map, 1 step of the scale bar is 50 km. The valley is 2 steps away. How far?', ['52 km', '25 km', '100 km'], 2, '2 × 50 km = 100 km.')] },
    ],
  },
  {
    id: 'm-perimeter', subject: 'Math', title: 'Shapes and perimeter', blurb: 'Adding sides, squares, multiplying big numbers',
    steps: [
      { title: 'All the way around', learn: 'Perimeter is the distance all the way around a shape. Walk around the edge and add up every side.', visual: { k: 'rect', w: '4 m', h: '3 m' },
        qs: [q('A rectangle has sides of 4, 3, 4 and 3 m. What is its perimeter?', ['7 m', '12 m', '14 m'], 2, '4 + 3 + 4 + 3 = 14 m.'),
             q('How many sides does a square have?', ['4', '3', '5'], 0, 'A square has 4 sides, all the same length.'),
             q('A triangle has sides of 2, 3 and 4 cm. What is its perimeter?', ['9 cm', '24 cm', '7 cm'], 0, '2 + 3 + 4 = 9 cm.')] },
      { title: 'Squares', learn: 'A square has 4 equal sides, so its perimeter is 4 times one side. A square with 5 m sides has a perimeter of 4 × 5 = 20 m.', visual: { k: 'rect', w: '5 m', h: '5 m', square: true },
        qs: [q('A square has 3 m sides. What is its perimeter?', ['9 m', '12 m', '6 m'], 1, '4 × 3 = 12 m.'),
             q('A square has 10 cm sides. What is its perimeter?', ['40 cm', '14 cm', '100 cm'], 0, '4 × 10 = 40 cm.'),
             q('A square\u2019s perimeter is 8 m. How long is each side?', ['4 m', '2 m', '6 m'], 1, '8 ÷ 4 = 2 m.')] },
      { title: 'Multiplying big numbers', learn: 'For big sides, multiply in parts. 4 × 230 is 4 × 200 = 800, plus 4 × 30 = 120. Add them: 800 + 120 = 920.',
        qs: [q('4 × 100 = ?', ['400', '104', '40'], 0, '4 hundreds = 400.'),
             q('4 × 25 = ?', ['29', '100', '80'], 1, '4 × 20 = 80 and 4 × 5 = 20; 80 + 20 = 100.'),
             q('4 × 120 = ?', ['124', '420', '480'], 2, '4 × 100 = 400 and 4 × 20 = 80; 400 + 80 = 480.')] },
      { title: 'Game level', learn: 'The Great Pyramid sits on a square base. To find the distance around it, multiply one side by 4.', visual: { k: 'rect', w: '230 m', h: '230 m', square: true },
        qs: [q('The Great Pyramid\u2019s square base has sides of about 230 m. What is its perimeter?', ['234 m', '920 m', '460 m'], 1, '4 × 230 = 800 + 120 = 920 m.'),
             q('A square stone block has 2 m sides. What is its perimeter?', ['8 m', '4 m', '6 m'], 0, '4 × 2 = 8 m.'),
             q('A dig pit is a rectangle 6 m long and 4 m wide. What is its perimeter?', ['10 m', '24 m', '20 m'], 2, '6 + 4 + 6 + 4 = 20 m.')] },
    ],
  },
  {
    id: 'm-numerals', subject: 'Math', title: 'Place value and Egyptian numbers', blurb: 'Ones, tens and hundreds, then reading Egyptian numerals',
    steps: [
      { title: 'Place value', learn: 'Every digit has a place. In 23, the 2 means 2 tens, which is 20, and the 3 means 3 ones. So 23 is 20 + 3.', visual: { k: 'blocks', tens: 2, ones: 3 },
        qs: [q('In 47, what does the 4 mean?', ['4 ones', '4 tens', '4 hundreds'], 1, 'The 4 is in the tens place: 40.'),
             q('2 tens and 6 ones make which number?', ['26', '62', '8'], 0, '20 + 6 = 26.'),
             q('Which number has 5 hundreds?', ['50', '15', '512'], 2, 'In 512, the 5 is in the hundreds place: 500.')] },
      { title: 'Egyptian symbols', learn: 'Egyptians wrote numbers with pictures. A stroke means 1. A heel bone, shaped like an arch, means 10. A coil of rope means 100.', visual: { k: 'numerals', n: 111, legend: true },
        qs: [q('What is the heel bone ∩ worth?', ['1', '10', '100'], 1, 'The heel bone means 10.'),
             q('What number is | | | ?', ['3', '30', '111'], 0, 'Three strokes: 1 + 1 + 1 = 3.'),
             q('What number is ∩ ∩ ?', ['2', '11', '20'], 2, 'Two heel bones: 10 + 10 = 20.')] },
      { title: 'Reading Egyptian numbers', learn: 'To read an Egyptian number, add up the symbols. Three heel bones and two strokes is 10 + 10 + 10 + 1 + 1, which is 32.', visual: { k: 'numerals', n: 32 },
        qs: [q('What number is ∩ | | | | ?', ['14', '41', '5'], 0, '10 + 4 ones = 14.'),
             q('What number is ∩ ∩ ∩ ∩ | ?', ['5', '41', '14'], 1, '4 tens = 40, plus 1 = 41.'),
             q('How would a scribe write 12?', ['∩ | |', '| ∩ ∩', '∩ ∩ |'], 0, '12 = one ten and two ones: ∩ | |.')] },
      { title: 'Game level', learn: 'Ahmose the scribe uses these symbols in the market. Count the tens first, then the ones.', visual: { k: 'numerals', n: 23 },
        qs: [q('What number is ∩ ∩ | | | ?', ['5', '23', '32'], 1, '2 tens = 20, plus 3 ones = 23.'),
             q('A coil of rope, one heel bone and two strokes. What number?', ['112', '13', '1,102'], 0, '100 + 10 + 2 = 112.'),
             q('How would a scribe write 31?', ['| | | ∩', '∩ | | |', '∩ ∩ ∩ |'], 2, '31 = three tens and one one: ∩ ∩ ∩ |.')] },
    ],
  },
  // ================= SCIENCE =================
  {
    id: 's-fossils', subject: 'Science', title: 'How fossils form', blurb: 'What fossils are, how they form, and what they tell us',
    steps: [
      { title: 'What is a fossil?', learn: 'A fossil is what is left of a living thing from long, long ago: a bone, a shell, a tooth, or a footprint or leaf pressed into rock.',
        qs: [q('Which one could be a fossil?', ['A dinosaur footprint in rock', 'A plastic toy', 'A rain cloud'], 0, 'Fossils are traces of ancient living things kept in rock.'),
             q('Where are most fossils found?', ['In the sky', 'In rock', 'In rivers of lava'], 1, 'Fossils are kept in rock, often rock that formed from mud or sand.'),
             q('A fossil shell tells us that…', ['shells are made of stone', 'it rained yesterday', 'a sea animal lived there long ago'], 2, 'A fossil is evidence of a living thing from the past.')] },
      { title: 'How a bone becomes stone', learn: 'First an animal dies. Mud or sand buries it quickly. Over a very long time, minerals in the water fill the bone and turn it to stone. Much later, rock wears away and the fossil is found.', visual: { k: 'steps', items: ['Animal dies', 'Buried in mud', 'Minerals fill the bone', 'Rock wears away: found!'] },
        qs: [q('What has to happen soon after the animal dies?', ['It is buried quickly by mud or sand', 'It is left in the sun', 'It floats away'], 0, 'Fast burial keeps the bones safe from air and scavengers.'),
             q('What turns a buried bone into stone?', ['Fire', 'Minerals in water', 'Wind'], 1, 'Water carries minerals that slowly fill the bone and harden.'),
             q('How long does it take to make a fossil?', ['A few days', 'One year', 'Thousands to millions of years'], 2, 'Fossils form very slowly, over thousands to millions of years.')] },
      { title: 'Why fossils are rare', learn: 'Most living things rot away or get eaten, so they never become fossils. Only the ones buried fast, away from air, have a chance. Hard parts like bones, teeth and shells last best.',
        qs: [q('Which part of an animal is most likely to become a fossil?', ['Its fur', 'Its teeth', 'Its eyes'], 1, 'Hard parts like teeth, bones and shells last longest.'),
             q('Why don\u2019t most animals become fossils?', ['They rot or get eaten first', 'They are too small', 'Fossils only form in zoos'], 0, 'Without fast burial, the remains break down.'),
             q('A jellyfish fossil is very rare. Why?', ['Jellyfish never lived long ago', 'Jellyfish live in trees', 'Jellyfish have no hard parts'], 2, 'Soft bodies rot quickly, so they are rarely kept.')] },
      { title: 'Game level', learn: 'Fossils are clues. Sea fossils found high on land mean the land was once under the sea. Ammonites are related to today\u2019s octopus and nautilus, and trilobites crawled on ancient ocean floors.',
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
      { title: 'Adaptations', learn: 'An adaptation is a body part or behavior that helps an animal survive where it lives. Flippers help whales swim, and a blowhole lets them breathe at the surface.',
        qs: [q('What is an adaptation?', ['A body part that helps an animal survive', 'A kind of rock', 'A type of weather'], 0, 'Adaptations help animals live in their home.'),
             q('Why do whales have a blowhole on top of their head?', ['To eat', 'To breathe at the surface easily', 'To hear'], 1, 'They can breathe without lifting their whole head out of the water.'),
             q('Which is an adaptation for swimming?', ['Fur boots', 'Long claws for digging', 'Flippers'], 2, 'Flippers push through the water.')] },
      { title: 'Change over time', learn: 'Over millions of years, living things slowly change. Fossils from different ages let us see those changes step by step, like frames in a flip book.', visual: { k: 'steps', items: ['Pakicetus: walked on land', 'Ambulocetus: walked and swam', 'Basilosaurus: tiny back legs', 'Whales today: no back legs'] },
        qs: [q('How fast do animals change over time?', ['Very slowly, over millions of years', 'In one day', 'In one year'], 0, 'These changes take a very long time.'),
             q('How do scientists see how animals changed?', ['By guessing', 'By comparing fossils from different ages', 'By asking whales'], 1, 'Fossils from older and younger rocks show the changes.'),
             q('Which came first?', ['Whales today', 'Basilosaurus', 'Pakicetus'], 2, 'Pakicetus is the oldest of these, about 50 million years ago.')] },
      { title: 'Whales had legs', learn: 'The ancestors of whales walked on land on four legs. Over time their back legs shrank and their nostrils moved up the head to become a blowhole.',
        qs: [q('The earliest whale ancestors lived…', ['on land', 'in trees', 'in the deep ocean only'], 0, 'They were four-legged land animals.'),
             q('What happened to whales\u2019 back legs over time?', ['They got longer', 'They shrank and disappeared', 'They became wings'], 1, 'Legs weren\u2019t needed for swimming, so they slowly shrank.'),
             q('A whale\u2019s blowhole started out as…', ['an ear', 'a mouth', 'nostrils on its nose'], 2, 'The nostrils slowly moved up to the top of the head.')] },
      { title: 'Game level', learn: 'At the Valley of the Whales you met Basilosaurus, about 18 m long and 40 million years old. On the timeline, the bigger a whale\u2019s back legs, the longer ago it lived.',
        qs: [q('What surprising feature did the early whale Basilosaurus have?', ['Wings', 'Tiny back legs', 'A shell'], 1, 'Basilosaurus still had small back legs, left over from land ancestors.'),
             q('On the whale timeline, which whale lived longest ago?', ['The one with the biggest back legs', 'The one with no legs', 'The biggest one'], 0, 'Older whales had bigger legs.'),
             q('Why are whale fossils found in the Egyptian desert?', ['Whales walked there', 'People carried them there', 'The desert was once a sea'], 2, 'A shallow sea covered the area 40 million years ago.')] },
    ],
  },
  {
    id: 's-forces', subject: 'Science', title: 'Science in ancient Egypt', blurb: 'Ramps, magnets, what fire needs, and why salt stops rotting',
    steps: [
      { title: 'Pushes, pulls and ramps', learn: 'A force is a push or a pull. A ramp is a simple machine: pushing a heavy block up a long, gentle ramp takes less force than lifting it straight up.',
        qs: [q('A force is…', ['a push or a pull', 'a kind of stone', 'a color'], 0, 'Every push or pull is a force.'),
             q('Which ramp makes a heavy block easier to move up?', ['A short, steep ramp', 'A long, gentle ramp', 'No ramp at all'], 1, 'A gentle ramp spreads the work over a longer distance.'),
             q('A ramp is a kind of…', ['animal', 'food', 'simple machine'], 2, 'Ramps, levers and wheels are simple machines.')] },
      { title: 'Magnets and compasses', learn: 'A compass needle is a tiny magnet. Earth acts like a giant magnet, so the needle lines up and points north.',
        qs: [q('A compass needle is a…', ['magnet', 'piece of wood', 'feather'], 0, 'The needle is magnetized.'),
             q('Why does a compass point north?', ['The wind pushes it', 'It lines up with Earth\u2019s magnetism', 'The Sun pulls it'], 1, 'Earth\u2019s magnetic field turns the magnet.'),
             q('Which would a magnet pick up?', ['A wooden spoon', 'A paper map', 'An iron nail'], 2, 'Magnets attract iron.')] },
      { title: 'What fire needs', learn: 'A fire needs three things: fuel to burn, heat, and oxygen from the air. Take one away and the fire goes out.', visual: { k: 'steps', items: ['Fuel', 'Heat', 'Oxygen', '= Fire'] },
        qs: [q('Which gas from the air does a flame need?', ['Oxygen', 'Smoke', 'Steam'], 0, 'Flames use oxygen from the air.'),
             q('Putting a lid on a candle jar makes it go out. Why?', ['The lid is cold', 'The flame uses up the oxygen', 'The candle gets wet'], 1, 'Without fresh air, the oxygen runs out.'),
             q('Which is not one of the three things a fire needs?', ['Fuel', 'Heat', 'Water'], 2, 'Water puts fires out.')] },
      { title: 'Game level', learn: 'In the tomb, Egyptians dried bodies with natron salt, because germs that cause rotting need water to grow. And deep in the tomb, a torch can run out of oxygen.',
        qs: [q('Mummies were dried with natron salt. Why does that stop rotting?', ['Germs need water to grow', 'Salt is shiny', 'Salt smells nice'], 0, 'Salt pulls out the water, so germs can\u2019t grow.'),
             q('Deep in the tomb, a torch flame goes out. Why?', ['Ghosts blow it out', 'The flame runs out of oxygen', 'The walls are too cold'], 1, 'Little fresh air reaches deep inside.'),
             q('Why does a compass needle point north?', ['The Sun pulls it', 'The wind pushes it', 'It lines up with Earth\u2019s magnetic field'], 2, 'The needle is a magnet.')] },
    ],
  },
  // ================= HISTORY =================
  {
    id: 'h-writing', subject: 'History', title: 'Writing and hieroglyphs', blurb: 'Why writing mattered, reading hieroglyphs, cartouches and papyrus',
    steps: [
      { title: 'Why people write', learn: 'Writing lets people remember things exactly: who paid taxes, what was traded, and the laws of the land. In Egypt, scribes were trained for years to read and write.',
        qs: [q('Why did a big kingdom like Egypt need writing?', ['To keep records of taxes and trade', 'To make pictures for fun only', 'To talk to animals'], 0, 'Written records helped run the kingdom.'),
             q('An Egyptian who read and wrote for a job was a…', ['farmer', 'scribe', 'sailor'], 1, 'Scribes kept the records.'),
             q('Why is writing better than just remembering?', ['It is faster to forget', 'It needs no tools', 'It keeps information exactly, for a long time'], 2, 'Memories fade; writing lasts.')] },
      { title: 'Hieroglyphs', learn: 'Hieroglyphs are pictures that stand for sounds and ideas. They can be written left to right or right to left: you read toward the faces of the people and animals.',
        qs: [q('Hieroglyphs are…', ['pictures that stand for sounds and ideas', 'numbers only', 'a kind of paint'], 0, 'Each picture can stand for a sound or an idea.'),
             q('How do you know which way to read hieroglyphs?', ['Always left to right', 'Read toward the faces of people and animals', 'Start at the bottom'], 1, 'The faces look toward the start of the line.'),
             q('Can hieroglyphs be written right to left?', ['No, never', 'Only on Tuesdays', 'Yes'], 2, 'They can go either way, or even top to bottom.')] },
      { title: 'Cartouches', learn: 'A cartouche is an oval drawn around a royal name, to protect it. Ramesses\u2019s name starts with the sign for the sun god Ra, put first out of respect.',
        qs: [q('A cartouche is an oval drawn around…', ['a map of the Nile', 'a royal name', 'a recipe'], 1, 'Only royal names went inside a cartouche.'),
             q('In Ramesses\u2019s name, which comes first out of respect?', ['The god\u2019s name, Ra', 'The word king', 'His birthday'], 0, 'The god\u2019s name was honored by going first.'),
             q('Why was the oval drawn around the name?', ['To make it smaller', 'To hide it', 'To protect it'], 2, 'The loop of rope was a sign of protection.')] },
      { title: 'Game level', learn: 'Scribes wrote on papyrus, a paper made from reeds that grew along the Nile. In the market and the tomb you read hieroglyphs and wrote a royal name.',
        qs: [q('Papyrus paper was made from…', ['tree bark', 'Nile river reeds', 'animal skin'], 1, 'Papyrus reeds were sliced, pressed and dried into sheets.'),
             q('A cartouche is an oval drawn around…', ['a royal name', 'a recipe', 'a map'], 0, 'It protects a king or queen\u2019s name.'),
             q('How do you know which way to read hieroglyphs?', ['Always left to right', 'Start at the bottom', 'Read toward the faces of people and animals'], 2, 'Faces point to where the line begins.')] },
    ],
  },
  {
    id: 'h-trade', subject: 'History', title: 'Trade and daily life', blurb: 'Swapping goods, deben weights, and jobs in ancient Egypt',
    steps: [
      { title: 'Trading', learn: 'Long ago there were no coins in Egypt. People traded: they swapped things they had for things they needed, like bread for sandals.',
        qs: [q('Trading means…', ['swapping goods', 'stealing', 'throwing things away'], 0, 'People swapped what they had for what they needed.'),
             q('A farmer has extra wheat and needs a pot. What can she do?', ['Throw the wheat away', 'Trade wheat with a potter', 'Wait for coins to be invented'], 1, 'She swaps her wheat for a pot.'),
             q('Did people in ancient Egypt use paper money?', ['Yes, lots', 'Only kings did', 'No'], 2, 'They traded goods and used weights to value them.')] },
      { title: 'Deben weights', learn: 'To make trading fair, Egyptians valued goods in deben, a weight of copper. A merchant weighed goods on a balance scale against deben weights.',
        qs: [q('Egyptian merchants valued goods against copper weights called…', ['dollars', 'deben', 'cubits'], 1, 'A deben was a set weight of copper.'),
             q('What tool did merchants use to compare weights?', ['A balance scale', 'A compass', 'A ruler'], 0, 'The scale balanced goods against deben weights.'),
             q('Why were deben weights useful?', ['They were pretty', 'They were light', 'They made trades fair'], 2, 'Everyone agreed what a deben was worth.')] },
      { title: 'Jobs in Egypt', learn: 'Most Egyptians were farmers. Others were merchants, scribes, boat builders, bakers, priests and stone workers. Each job helped the kingdom run.',
        qs: [q('What job did most Egyptians have?', ['Farmer', 'Pharaoh', 'Scribe'], 0, 'Most people farmed the land by the Nile.'),
             q('A person who sold goods at the market was a…', ['priest', 'merchant', 'sailor'], 1, 'Merchants traded goods.'),
             q('Who kept written records?', ['Bakers', 'Farmers', 'Scribes'], 2, 'Scribes could read and write.')] },
      { title: 'Game level', learn: 'In the market, Nefer weighs goods against deben, and Ahmose the scribe keeps the records. Comparing trade then and now helps you understand both.',
        qs: [q('Egyptian merchants weighed goods against copper weights called…', ['cubits', 'dollars', 'deben'], 2, 'Deben were the copper weights.'),
             q('How is paying with deben different from paying with money today?', ['Goods were weighed against copper', 'It used credit cards', 'It used paper bills'], 0, 'Value was measured by weight, not printed money.'),
             q('Who kept the market\u2019s records?', ['The pharaoh', 'A scribe', 'A sailor'], 1, 'Scribes wrote down trades and taxes.')] },
    ],
  },
  {
    id: 'h-nile', subject: 'History', title: 'The Nile and farming', blurb: 'The yearly flood, measuring it, watering fields and boats',
    steps: [
      { title: 'A river in the desert', learn: 'Egypt is mostly desert, but the Nile River runs through it. Almost everyone lived along its banks, where there was water for drinking, farming and travel.',
        qs: [q('Where did most Egyptians live?', ['Along the Nile River', 'In the middle of the desert', 'On mountains'], 0, 'The river gave them water and good soil.'),
             q('Egypt is mostly…', ['forest', 'desert', 'ice'], 1, 'Without the Nile, it would be almost all desert.'),
             q('Which was the Nile used for?', ['Only swimming', 'Nothing', 'Water, farming and travel'], 2, 'It was Egypt\u2019s lifeline.')] },
      { title: 'The yearly flood', learn: 'Every summer the Nile flooded. When the water went down, it left rich, dark mud on the fields. Farmers planted their crops in this mud.',
        qs: [q('What did the flood leave on the fields?', ['Rich, dark mud', 'Sand', 'Salt'], 0, 'The mud was full of nutrients for crops.'),
             q('When did the Nile flood?', ['Every winter', 'Every summer', 'Every hundred years'], 1, 'The flood came each summer.'),
             q('Why was the flood good for farmers?', ['It washed away the crops', 'It brought fish to the fields only', 'It made the soil good for crops'], 2, 'The new mud fed the crops.')] },
      { title: 'Tools for water', learn: 'A nilometer measured how high the flood rose, in cubits. A shaduf, a pole with a bucket and a weight, lifted river water to the fields.',
        qs: [q('What did a nilometer measure?', ['How high the Nile rose', 'The time at night', 'How heavy fish were'], 0, 'Steps or marks showed the flood\u2019s height.'),
             q('What was a shaduf used for?', ['Grinding wheat', 'Lifting river water to fields', 'Steering boats'], 1, 'It swung water up from the river.'),
             q('The flood was measured in…', ['meters', 'miles', 'cubits'], 2, 'A cubit was about the length of a forearm.')] },
      { title: 'Game level', learn: 'On the Nile River Voyage, boats floated north with the current and sailed south with the north wind. A flood that was too low meant hunger; too high meant damage.',
        qs: [q('What would happen in a year when the flood was too low?', ['Not enough crops: hunger', 'Too many fish', 'Nothing changes'], 0, 'Less mud and water meant poor harvests.'),
             q('What was a nilometer used for?', ['Catching fish', 'Measuring how high the Nile rose', 'Telling the time'], 1, 'It measured the flood.'),
             q('What did farmers use a shaduf for?', ['Steering boats', 'Grinding wheat', 'Lifting river water to their fields'], 2, 'A bucket, a pole and a counterweight.')] },
    ],
  },
  {
    id: 'h-pyramids', subject: 'History', title: 'Pyramids and pharaohs', blurb: 'Who pharaohs were, who built the pyramids, and how',
    steps: [
      { title: 'Pharaohs', learn: 'A pharaoh was the king or queen of Egypt. Egyptians believed the pharaoh was a link between the people and the gods.',
        qs: [q('A pharaoh was…', ['the ruler of Egypt', 'a kind of boat', 'a farmer'], 0, 'Pharaohs ruled Egypt.'),
             q('Egyptians believed the pharaoh connected people with…', ['the sea', 'the gods', 'other countries only'], 1, 'The pharaoh was seen as close to the gods.'),
             q('Could a pharaoh be a woman?', ['No, never', 'Only in stories', 'Yes, a few were'], 2, 'Hatshepsut is a famous female pharaoh.')] },
      { title: 'Why pyramids?', learn: 'The Great Pyramid of Giza was built as a tomb for the pharaoh Khufu, about 4,500 years ago. Its sides face almost exactly north, south, east and west.',
        qs: [q('The Great Pyramid was built as a…', ['tomb for a pharaoh', 'market', 'house for farmers'], 0, 'It was Khufu\u2019s tomb.'),
             q('About how old is the Great Pyramid?', ['45 years', '4,500 years', '45 million years'], 1, 'It was built about 4,500 years ago.'),
             q('Which way do the pyramid\u2019s sides face?', ['Randomly', 'All toward the river', 'North, south, east and west'], 2, 'They line up almost perfectly with the directions.')] },
      { title: 'Building it', learn: 'Organized teams of paid workers built the pyramid from about 2.3 million stone blocks. They dragged blocks on sledges and pulled them up ramps.',
        qs: [q('Who built the Great Pyramid?', ['Organized teams of paid workers', 'One pharaoh by himself', 'Robots'], 0, 'Skilled workers were paid in food and goods.'),
             q('How did workers get blocks higher up?', ['Cranes with motors', 'Ramps', 'Helicopters'], 1, 'Ramps were a simple machine for lifting.'),
             q('About how many blocks are in the Great Pyramid?', ['230', '23,000', '2.3 million'], 2, 'About 2.3 million blocks.')] },
      { title: 'Game level', learn: 'At Giza, Senenmut the builder explained how the pyramid was made. When it was new, it was covered in smooth, shining white limestone.',
        qs: [q('Who built the Great Pyramid?', ['Robots', 'Organized teams of paid workers', 'One pharaoh by himself'], 1, 'Teams of workers, organized into crews.'),
             q('When it was new, the Great Pyramid was covered in…', ['shining white limestone', 'bright red paint', 'grass'], 0, 'The smooth casing stones shone in the sun.'),
             q('Why does a long, gentle ramp make a heavy block easier to move?', ['It is shorter', 'It is made of gold', 'You push with less force over a longer distance'], 2, 'That is how a ramp works.')] },
    ],
  },
  {
    id: 'h-afterlife', subject: 'History', title: 'Beliefs and the afterlife', blurb: 'Mummies, tombs, and what Egyptians believed',
    steps: [
      { title: 'Life after death', learn: 'Ancient Egyptians believed in an afterlife, a life after death. They thought a person\u2019s spirit, the ka, needed their body and their belongings to live on.',
        qs: [q('What did Egyptians believe happened after death?', ['A new life in the afterlife', 'Nothing at all', 'They turned into birds'], 0, 'They believed in the afterlife.'),
             q('The Egyptian word for a person\u2019s spirit is…', ['the deben', 'the ka', 'the shaduf'], 1, 'The ka was the life force.'),
             q('Why did they keep the body safe?', ['To scare robbers', 'For a museum', 'The spirit needed it in the afterlife'], 2, 'The ka returned to the body.')] },
      { title: 'Mummies', learn: 'To keep a body from rotting, priests dried it with natron salt, then wrapped it in linen. Organs were kept in canopic jars.',
        qs: [q('What did priests use to dry a body?', ['Natron salt', 'Sugar', 'Sand only'], 0, 'Natron pulls out water.'),
             q('What were canopic jars for?', ['Holding water', 'Holding the organs', 'Cooking'], 1, 'Each jar held an organ.'),
             q('What were mummies wrapped in?', ['Paper', 'Leather', 'Linen cloth'], 2, 'Long strips of linen.')] },
      { title: 'Tombs', learn: 'Tombs were filled with things for the afterlife: food, furniture, jewelry and ushabti figures, little statues meant to do work for the person. Scarab amulets stood for rebirth.',
        qs: [q('Why did Egyptians leave food in tombs?', ['To feed the spirit in the afterlife', 'For the workers\u2019 lunch', 'To attract animals'], 0, 'The ka needed food.'),
             q('What were ushabti figures for?', ['Toys', 'To do work for the person in the afterlife', 'To scare robbers'], 1, 'They were magical helpers.'),
             q('The scarab beetle stood for…', ['war', 'rain', 'rebirth and the rising Sun'], 2, 'The scarab was linked to the sun god Khepri.')] },
      { title: 'Game level', learn: 'In the Pharaoh\u2019s Tomb, Meritamun showed you a royal burial. Later pharaohs were buried in hidden tombs, because pyramids were easy targets for tomb robbers.',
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
