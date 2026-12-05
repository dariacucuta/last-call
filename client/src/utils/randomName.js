// "🎲 Pick one for me": builds a fun username like "brave-avocado-427".

const ADJECTIVES = ['brave', 'sleepy', 'crunchy', 'happy', 'spicy', 'fresh', 'zesty', 'tiny', 'mighty', 'sneaky', 'jolly', 'cosmic'];
const FOODS = ['avocado', 'banana', 'pickle', 'carrot', 'muffin', 'noodle', 'pepper', 'mango', 'potato', 'waffle', 'kiwi', 'radish'];

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export function randomUsername() {
  const number = Math.floor(Math.random() * 900) + 100; // 100..999
  return `${pick(ADJECTIVES)}-${pick(FOODS)}-${number}`;
}
