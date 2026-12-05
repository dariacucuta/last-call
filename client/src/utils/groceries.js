// Everything the UI needs to know about groceries: categories, units,
// emojis, freshness moods and number formatting.

export const UNITS = ['pcs', 'L', 'kg', 'g'];

// Typical shelf life (in days) used to pre-fill the expiration date
export const CATEGORIES = {
  dairy: { label: 'Dairy', emoji: '🥛', shelfLifeDays: 7 },
  produce: { label: 'Produce', emoji: '🥕', shelfLifeDays: 5 },
  bakery: { label: 'Bakery', emoji: '🍞', shelfLifeDays: 4 },
  meat: { label: 'Meat', emoji: '🍗', shelfLifeDays: 3 },
  pantry: { label: 'Pantry', emoji: '🥫', shelfLifeDays: 180 },
  frozen: { label: 'Frozen', emoji: '🧊', shelfLifeDays: 90 },
  other: { label: 'Other', emoji: '🛒', shelfLifeDays: 7 }
};

// A few names get their own emoji; everything else uses the category emoji
const NAME_EMOJIS = [
  ['milk', '🥛'], ['egg', '🥚'], ['cheese', '🧀'], ['cheddar', '🧀'], ['yogurt', '🥣'],
  ['bread', '🍞'], ['apple', '🍎'], ['banana', '🍌'], ['tomato', '🍅'], ['spinach', '🥬'],
  ['lettuce', '🥬'], ['carrot', '🥕'], ['avocado', '🥑'], ['chicken', '🍗'], ['fish', '🐟'],
  ['rice', '🍚'], ['pasta', '🍝'], ['coffee', '☕'], ['pea', '🫛'], ['butter', '🧈']
];

export function emojiFor(name, category) {
  const lowerName = name.toLowerCase();
  const match = NAME_EMOJIS.find(([word]) => lowerName.includes(word));
  return match ? match[1] : (CATEGORIES[category]?.emoji ?? '🛒');
}

// The "freshness mood" of each status: a face + a word (never color alone)
export const MOODS = {
  fresh: { face: '😄', label: 'Fresh' },
  soon: { face: '😬', label: 'Expiring soon' },
  today: { face: '😱', label: 'Expires today' },
  expired: { face: '👻', label: 'Expired' },
  finished: { face: '✅', label: 'Finished' }
};

// 2 -> '2', 0.5 -> '0.5', 1.3333 -> '1.33'
export function formatNumber(value) {
  return String(Math.round(value * 100) / 100);
}

// "2 of 6 left" (pieces) or "0.5 of 1 kg left"
export function formatQuantityLeft(grocery) {
  const unit = grocery.unit === 'pcs' ? '' : ` ${grocery.unit}`;
  return `${formatNumber(grocery.availableQuantity)} of ${formatNumber(grocery.historicQuantity)}${unit} left`;
}

// The "Quick add" buttons on the empty fridge: one click adds the grocery
// with a usual quantity; the expiration date comes from the category's shelf life.
export const QUICK_ADD = [
  { name: 'Milk', category: 'dairy', unit: 'L', quantity: 1 },
  { name: 'Eggs', category: 'other', unit: 'pcs', quantity: 10 },
  { name: 'Bread', category: 'bakery', unit: 'pcs', quantity: 1 },
  { name: 'Bananas', category: 'produce', unit: 'pcs', quantity: 6 },
  { name: 'Chicken', category: 'meat', unit: 'kg', quantity: 1 },
  { name: 'Yogurt', category: 'dairy', unit: 'pcs', quantity: 4 },
  { name: 'Tomatoes', category: 'produce', unit: 'pcs', quantity: 5 },
  { name: 'Cheese', category: 'dairy', unit: 'pcs', quantity: 1 }
];
