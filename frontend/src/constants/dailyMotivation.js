export const DAILY_MOTIVATIONS = [
  { text: 'Small daily progress compounds into extraordinary results.', author: 'James Clear' },
  { text: 'The only way to do great work is to love what you do.', author: 'Steve Jobs' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'You don\'t have to be great to start, but you have to start to be great.', author: 'Zig Ziglar' },
  { text: 'Success is the sum of small efforts repeated day in and day out.', author: 'Robert Collier' },
  { text: 'The expert in anything was once a beginner.', author: 'Helen Hayes' },
  { text: 'It always seems impossible until it\'s done.', author: 'Nelson Mandela' },
  { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
  { text: 'The future depends on what you do today.', author: 'Mahatma Gandhi' },
  { text: 'Consistency is more important than perfection.', author: 'Unknown' },
  { text: 'Every interview is practice. Every rejection is data.', author: 'Unknown' },
  { text: 'Build systems, not just goals.', author: 'James Clear' },
  { text: 'Your code is read far more often than it is written.', author: 'Robert C. Martin' },
  { text: 'Simplicity is the soul of efficiency.', author: 'Austin O\'Malley' },
  { text: 'First, solve the problem. Then, write the code.', author: 'John Johnson' },
  { text: 'The best time to plant a tree was twenty years ago. The second best time is now.', author: 'Chinese Proverb' },
  { text: 'Courage is not the absence of fear, but action in spite of it.', author: 'Mark Twain' },
  { text: 'What you get by achieving your goals is not as important as what you become.', author: 'Zig Ziglar' },
  { text: 'Rest when you\'re done, not when you\'re tired.', author: 'Unknown' },
  { text: 'One day or day one. You decide.', author: 'Unknown' },
  { text: 'The harder you work for something, the greater you\'ll feel when you achieve it.', author: 'Unknown' },
  { text: 'Don\'t watch the clock; do what it does. Keep going.', author: 'Sam Levenson' },
  { text: 'Learning never exhausts the mind.', author: 'Leonardo da Vinci' },
  { text: 'A year from now you may wish you had started today.', author: 'Karen Lamb' },
  { text: 'Make each day your masterpiece.', author: 'John Wooden' },
  { text: 'Pressure makes diamonds.', author: 'George S. Patton' },
  { text: 'You are one LeetCode problem closer than you were yesterday.', author: 'Unknown' },
  { text: 'System design is storytelling with constraints.', author: 'Unknown' },
  { text: 'Show up. Even on the days you don\'t feel like it.', author: 'Unknown' },
  { text: 'Your preparation is your confidence.', author: 'Unknown' },
  { text: 'Done is better than perfect when perfect keeps you from starting.', author: 'Sheryl Sandberg' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
]

export function getDailyMotivation(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0)
  const dayOfYear = Math.floor((date - start) / 86400000)
  return DAILY_MOTIVATIONS[dayOfYear % DAILY_MOTIVATIONS.length]
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}