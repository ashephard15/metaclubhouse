/**
 * Things you can buy with the deben you earn by helping people.
 * Food fills your energy right away (you're hungry after all that exploring!);
 * gifts go in your pouch so you can give them to a friend.
 */
export interface ShopItem {
  id: string;
  name: string;
  price: number;
  /** Picture drawn with shapes (see ShopPanel). */
  icon: 'bread' | 'dates' | 'honey' | 'necklace' | 'fish' | 'figs';
  kind: 'food' | 'gift';
  /** Food: how much energy it gives back (energy goes up to 5). */
  energy?: number;
  blurb: string;
}

export const SHOPS: Record<string, { title: string; items: ShopItem[] }> = {
  nefer: {
    title: "Nefer's Market Stall",
    items: [
      { id: 'bread', name: 'Loaf of bread', price: 1, icon: 'bread', kind: 'food', energy: 1, blurb: 'Fresh from the clay oven. +1 energy' },
      { id: 'dates', name: 'Bowl of dates', price: 2, icon: 'dates', kind: 'food', energy: 2, blurb: 'Sweet fruit from the palm trees. +2 energy' },
      { id: 'honey', name: 'Jar of honey', price: 3, icon: 'honey', kind: 'food', energy: 3, blurb: 'Egyptians kept bees in clay hives. +3 energy' },
      { id: 'necklace', name: 'Faience necklace', price: 6, icon: 'necklace', kind: 'gift', blurb: 'Shiny blue beads. A gift for a friend!' },
    ],
  },
  ramses: {
    title: "Captain Ramses' Catch",
    items: [
      { id: 'fish', name: 'Grilled Nile fish', price: 2, icon: 'fish', kind: 'food', energy: 2, blurb: 'Caught this morning with the net. +2 energy' },
      { id: 'figs', name: 'Basket of figs', price: 1, icon: 'figs', kind: 'food', energy: 1, blurb: 'Picked on the riverbank. +1 energy' },
    ],
  },
};
