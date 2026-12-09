// The cast, as data. The 12 written heroes below are generated from the writers' own sheets, which are kept
// outside this repo. Do not edit them by hand, and do not add heroes here: a new hero is a row in roster.json.
// The 12 written heroes come first and stay exactly as written. Heroes from src/data/roster.json follow, in file order,
// because the order of the cast is part of what a seeded pull gives.
import type { HeroDef } from '../engine/types';
import rosterFile from './roster.json';
import { fromRoster, type RosterRow } from './roster';

const WRITTEN: HeroDef[] = [
  {
    "id": "hesper",
    "name": "Hesper Callow",
    "age": 52,
    "star": 1,
    "role": "medic",
    "town": "Brackwell",
    "trade": "Cookhouse keeper by the mill",
    "tutorialPick": true,
    "concept": "Hesper ran the cookhouse by the Brackwell mill for twenty six years and fed half the militia on feast days. Her son Aled was called in the spring draw and has not come home, and she half believes she has been lifted to the same work site and will find him over the next hill. She mothers everyone because a full plate is the only kind of control she has ever had. She is kind, loud, and terrible at being helped.",
    "sampleLine": "Sit down, lamb, there's barley in the pot, and nobody climbs a thing on an empty belly while I'm stood here.",
    "skills": [
      {
        "id": "hesper_warm_broth",
        "name": "Warm Broth",
        "kind": "skill",
        "what": "She cleans and binds the worst wound in the party and puts something hot in them, healing the most hurt ally a little."
      }
    ]
  },
  {
    "id": "tobin",
    "name": "Tobin Rudd",
    "age": 23,
    "star": 1,
    "role": "front",
    "town": "Dripstone",
    "trade": "Quarryman and wedge setter",
    "tutorialPick": true,
    "concept": "Tobin has cut stone in the Dripstone pits since he was twelve, in the same pit where his father died under a fallen face three years ago. He is huge, quiet and careful, a young man who trusts what he can lift and distrusts what he cannot see. He wants someone to tell him plainly what the work is and how long it lasts. He blames the pit's hired measurer for his father's death so loudly that nobody hears the doubt underneath.",
    "sampleLine": "Eleven steps from the bunks to the door. I counted twice. Floor's sound. Mostly. One flag rings hollow, by the third bed.",
    "skills": [
      {
        "id": "tobin_set_wedge",
        "name": "Set Wedge",
        "kind": "skill",
        "what": "He hammers an iron wedge into a heavy shape's joint so it staggers and cannot advance on the people behind him for a moment."
      }
    ]
  },
  {
    "id": "mave",
    "name": "Mave Fenwick",
    "age": 29,
    "star": 1,
    "role": "back",
    "town": "Saltreach",
    "trade": "Eel catcher",
    "tutorialPick": true,
    "concept": "Mave catches eels in the fen channels with gig and trap, and she can put a barbed gig into a ripple at twenty paces. Saltreach is the first town the sea will touch, and she grew up laughing at the water line on the salt shed because the other choice was crying. She is blunt, quick, generous with her last coin and hopeless at being serious when she should be. She wants her mother's debts paid and her town given somewhere dry to go.",
    "sampleLine": "Drip take it, the stew's grey again. Grey stew, grey stone, grey sky. Pass the salt, duckling, at least that came from home.",
    "skills": [
      {
        "id": "mave_ripple_gig",
        "name": "Ripple Gig",
        "kind": "skill",
        "what": "She reads the faintest movement and throws her barbed eel gig into a shape that is moving or half hidden, so it is hard to dodge."
      }
    ]
  },
  {
    "id": "vida",
    "name": "Vida Crane",
    "age": 57,
    "star": 1,
    "role": "scout",
    "town": "Footing",
    "trade": "Fixer",
    "tutorialPick": false,
    "concept": "Vida has lived at the foot of the Prop all her life and made her living there as a fixer: papers, introductions, lodgings, quiet favours. For twenty years the best paid favour was moving a name off the town rolls and another name on to fill the gap. She raised her brother's boy Kit after her brother went up and never came down, and she bought Kit off the roll three times before this draw caught them both. She is clever, dry and lonely, and she has never once said sorry.",
    "sampleLine": "Mister Rudd, that blanket is worth two bowls of barley to the right person. I am not saying I am the right person. I am saying think about it.",
    "skills": [
      {
        "id": "vida_read_the_hands",
        "name": "Read the Hands",
        "kind": "skill",
        "what": "She watches one foe the way she watches a liar, marking it so the party sees its next move coming and strikes it harder."
      }
    ]
  },
  {
    "id": "ambrose",
    "name": "Ambrose Dunmore",
    "age": 61,
    "star": 2,
    "role": "front",
    "town": "Brackwell",
    "trade": "Miller and militia drill master",
    "tutorialPick": false,
    "concept": "Ambrose has run the feast day drills of the Brackwell militia for forty years, with a polished coat, a pike and a voice that carries across three fields. He is courteous, old fashioned and completely sincere about duty. He knows he was taken to fight and believes that at last his drills will mean something. He has never once struck a person in anger, and he is quietly afraid he will freeze when it counts.",
    "sampleLine": "Three things, young sir. Boots off before sleep, feet dry, and a word of thanks to the cook. As we said on the green, an army marches on its feet and its manners.",
    "skills": [
      {
        "id": "ambrose_form_the_line",
        "name": "Form the Line",
        "kind": "skill",
        "what": "He calls the front row into step with his parade voice, and until the end of the next round each of them takes less harm."
      },
      {
        "id": "ambrose_dry_feet",
        "name": "Dry Feet",
        "kind": "passive",
        "what": "His foot care and marching pace mean the party tires more slowly on long floors."
      }
    ]
  },
  {
    "id": "joss",
    "name": "Joss Callender",
    "age": 33,
    "star": 2,
    "role": "scout",
    "town": "Keelrow",
    "trade": "Rope walker and former cart guard",
    "tutorialPick": false,
    "concept": "A Keelrow rope walker who spent his twenties laying hawser for hulls that may never float, and two seasons riding guard on the rope carts to Footing, which is how he came onto the guild's rolls. He jokes about drowning the way other men talk about weather, and he likes people more than he lets on. Everyone assumes he is a rigger who climbs masts, and he lets them, though a rope walk is a long low shed and he has never been higher than a hayloft.",
    "sampleLine": "Good stew. Last meal before the sea comes down, so I'd have a second bowl. Ha.",
    "skills": [
      {
        "id": "joss_lifeline",
        "name": "Lifeline",
        "kind": "skill",
        "what": "Once a climb he throws a line to an ally who goes down and hauls them clear of the shape that was on them. If no medic is on their feet when the climb ends, that ally is as likely to come home as if one were."
      },
      {
        "id": "joss_sure_knot",
        "name": "Sure Knot",
        "kind": "passive",
        "what": "Once a climb, while he is on his own feet, an ally he has roped keeps theirs when a blow should have put them down."
      }
    ]
  },
  {
    "id": "kit",
    "name": "Kit Crane",
    "age": 21,
    "star": 2,
    "role": "back",
    "town": "Footing",
    "trade": "Caravan guard with a crossbow",
    "tutorialPick": false,
    "concept": "Kit grew up at the foot of the Prop watching people go up, and he has wanted to be a Prop guard since he could walk. Captain Roe turned him down twice, so he signed on guarding supply carts on the Footing road with a crossbow he rebuilt himself. He is quick, cheerful, cocky and badly wants to be taken seriously. His aunt raised him and he loves her, and he is beginning to understand what she does for money.",
    "sampleLine": "Is it always this cold up here? Who does the watches? Not that I care. My aunt would've found us a better bunk by now. Not that I'm thinking about her.",
    "skills": [
      {
        "id": "kit_dark_shot",
        "name": "Dark Shot",
        "kind": "skill",
        "what": "He puts a bolt into a shape's weak joint even in murk or bad light, where other shooters miss."
      },
      {
        "id": "kit_spring_hand",
        "name": "Spring Hand",
        "kind": "passive",
        "what": "Between waves he resets jammed catches and bent springs, so the party's crossbows and traps do not fail in the next fight."
      }
    ]
  },
  {
    "id": "noemi",
    "name": "Noemi Fallow",
    "age": 36,
    "star": 3,
    "role": "medic",
    "town": "Lantern Fen",
    "trade": "Field medic",
    "tutorialPick": false,
    "concept": "A glow weed farmer's daughter who learned gentle measure at a cheap fen school, never in Ashlar, and spent ten years as a field medic for lamp caravans and for the crews at the foot of the Prop. She is calm, practical and quietly furious at how cheaply the guild spends people. She wants to keep everyone breathing and has learned not to want much more.",
    "sampleLine": "Show me your hand. How many lamps? Two. Good. Sleep with it above your heart.",
    "skills": [
      {
        "id": "noemi_strap_and_stick",
        "name": "Strap and Stick",
        "kind": "skill",
        "what": "Once a climb she splints a fallen ally where they lie. If no medic is on their feet when the climb ends, that ally is as likely to come home as if one were."
      },
      {
        "id": "noemi_lift_the_weight",
        "name": "Lift the Weight",
        "kind": "skill",
        "what": "With gentle measure she takes the weight off the most hurt ally's wounds and heals them."
      }
    ]
  },
  {
    "id": "pella",
    "name": "Pella Gault",
    "age": 38,
    "star": 3,
    "role": "caster",
    "town": "Dripstone",
    "trade": "Working measurer for hire at the quarries",
    "tutorialPick": false,
    "concept": "Pella is a Dripstone mason's daughter whose family sold their house to send her to Ashlar, and she came home a working measurer who lightens blocks for the quarry crews. She is exact, proud and cool, and she prefers numbers to people because numbers do not grieve. Three years ago a pit face fell on her shift and a man died before she could lift it. She wants her measure to hold out long enough to pay her family back.",
    "sampleLine": "It is not heavy, it is badly carried. Over your hips, not your shoulders. Thank you. That was seven stone of complaint for four stone of pot.",
    "skills": [
      {
        "id": "pella_slow_fall",
        "name": "Slow Fall",
        "kind": "skill",
        "what": "She catches the weight of a falling block or a struck companion and slows it, taking most of the force out of one heavy blow."
      },
      {
        "id": "pella_dead_weight",
        "name": "Dead Weight",
        "kind": "skill",
        "what": "She doubles the weight on one shape of the Press so it is crushed by its own load."
      }
    ]
  },
  {
    "id": "everard",
    "name": "Everard Coyle",
    "age": 66,
    "star": 4,
    "role": "caster",
    "town": "Ashlar",
    "trade": "High measurer and keeper of the load tables",
    "tutorialPick": false,
    "concept": "Everard comes from an old Ashlar family that has kept the guild's load tables for six generations, and he has sat on the panel that rates measurers for thirty years. He is courtly, learned and patronising, and he believes the tables the way other men believe in the dawn. He came on the Rated Call with dignity, because a keeper of the tables should not ask others to bear what he will not. He wants to prove, by climbing, that the tables are right.",
    "sampleLine": "One does not wish to correct the cook, but by the third column the barley would bear a little more salt. Forgive me. A lifetime of columns.",
    "skills": [
      {
        "id": "everard_true_eye",
        "name": "True Eye",
        "kind": "skill",
        "what": "He reads a shape or a wall by eye and marks its flaw, so the party's next blows on it land harder."
      },
      {
        "id": "everard_measured_press",
        "name": "Measured Press",
        "kind": "skill",
        "what": "He crushes one shape with measure, the weight figured to the exact stone."
      },
      {
        "id": "everard_ruled_brace",
        "name": "Ruled Brace",
        "kind": "exclusive",
        "what": "He lays a ruled line of measure across a cracking floor and holds it true, so nobody in the party can be dropped until the round ends."
      }
    ]
  },
  {
    "id": "fergus",
    "name": "Fergus Roe",
    "age": 48,
    "star": 4,
    "role": "front",
    "town": "Footing",
    "trade": "Captain of the Prop guard post",
    "tutorialPick": false,
    "concept": "Fergus has commanded the guard post at the foot of the Prop for fourteen years, holding the line where the Press seeps out and signing the papers for everyone who went up. He is big, red bearded, tired and decent in the ways that cost nothing, and he has made exactly enough bad bargains to keep his post. He knows the Plinth is where people die and that he sent them there. He wants to do one thing in his life he will not have to excuse.",
    "sampleLine": "Right. Packs under the bunks, boots by the bed. Sorry. Habit. Who's got the next watch? No one? Then it's me again.",
    "skills": [
      {
        "id": "fergus_gate_shove",
        "name": "Gate Shove",
        "kind": "skill",
        "what": "He drives his tall shield forward and knocks a shape back off its feet."
      },
      {
        "id": "fergus_next_watch",
        "name": "Next Watch",
        "kind": "skill",
        "what": "He steps in front of the companion who is worst off and takes the single blows meant for them until the end of the next round."
      },
      {
        "id": "fergus_hold_the_door",
        "name": "Hold the Door",
        "kind": "exclusive",
        "what": "He plants his shield in a doorway or gap, and nothing passes him for a long time, though he tires badly after."
      }
    ]
  },
  {
    "id": "wenna",
    "name": "Wenna Greave",
    "age": 71,
    "star": 5,
    "role": "caster",
    "town": "Saltreach",
    "trade": "Measurer and salter",
    "tutorialPick": false,
    "concept": "Forty years ago, when the Saltreach stump cracked and began to fall, Wenna held it up with measure through one whole night and the town lived. Every child in the lowlands knows the story. She trained in Ashlar on her town's pooled money, refused a guild chair twice, and went home to boil salt. She is slow, shrewd and very tired of being a story, and she watches the Plinth the way a salter watches weather.",
    "sampleLine": "She's low tonight. Hear her? Sit by me, child, and tell me who you trust up here. Not the brave ones. The ones you trust.",
    "skills": [
      {
        "id": "wenna_salt_poultice",
        "name": "Salt Poultice",
        "kind": "skill",
        "what": "She packs a wound with salt, stopping the bleeding and keeping the rot out."
      },
      {
        "id": "wenna_taste_the_drip",
        "name": "Taste the Drip",
        "kind": "exclusive",
        "what": "She tastes the seep on a floor and names where the Press will rise next, so the party strikes first."
      },
      {
        "id": "wenna_long_night",
        "name": "Long Night",
        "kind": "exclusive",
        "what": "She holds a heavy shape still with measure, so it loses its next two turns."
      }
    ]
  }
];

export const CAST: HeroDef[] = [...WRITTEN, ...(rosterFile as RosterRow[]).map((row) => fromRoster(row))];

/** A lookup by id. The cast never changes during play, so the map is built once. */
const BY_ID: Map<string, HeroDef> = new Map(CAST.map((h) => [h.id, h]));

export function castById(id: string): HeroDef | undefined {
  return BY_ID.get(id);
}

/** Pairs whose two pieces of home knowledge, set side by side, hint at one hidden truth. */
export const CLUE_PAIRS: [string, string][] = [["tobin","pella"],["mave","noemi"],["vida","fergus"],["kit","everard"],["joss","ambrose"],["hesper","wenna"]];
