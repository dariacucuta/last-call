// Picks an emoji for a grocery, used in the push notification text.
// (The React app has the same list in client/src/utils/groceries.js.)

const CATEGORY_EMOJIS = {
  dairy: '🥛', produce: '🥕', bakery: '🍞', meat: '🍗', pantry: '🥫', frozen: '🧊', other: '🛒'
};

const NAME_EMOJIS = [
  ['milk', '🥛'], ['egg', '🥚'], ['cheese', '🧀'], ['cheddar', '🧀'], ['yogurt', '🥣'],
  ['bread', '🍞'], ['apple', '🍎'], ['banana', '🍌'], ['tomato', '🍅'], ['spinach', '🥬'],
  ['lettuce', '🥬'], ['carrot', '🥕'], ['avocado', '🥑'], ['chicken', '🍗'], ['fish', '🐟'],
  ['rice', '🍚'], ['pasta', '🍝'], ['coffee', '☕'], ['pea', '🫛'], ['butter', '🧈']
];

function emojiFor(name, category) {
  const lowerName = name.toLowerCase();
  const match = NAME_EMOJIS.find(([word]) => lowerName.includes(word));
  return match ? match[1] : (CATEGORY_EMOJIS[category] ?? '🛒');
}

module.exports = { emojiFor };
