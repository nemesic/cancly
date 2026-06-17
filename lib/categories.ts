export type Category = {
  id: string;
  color: string;
  emoji: string;
};

export const CATEGORIES: Category[] = [
  { id: 'video', color: '#E11D48', emoji: '🎬' },
  { id: 'music', color: '#7C3AED', emoji: '🎧' },
  { id: 'gaming', color: '#2563EB', emoji: '🎮' },
  { id: 'work', color: '#0891B2', emoji: '💼' },
  { id: 'cloud', color: '#0D9488', emoji: '☁️' },
  { id: 'health', color: '#16A34A', emoji: '🏋️' },
  { id: 'education', color: '#D97706', emoji: '📚' },
  { id: 'news', color: '#9333EA', emoji: '📰' },
  { id: 'other', color: '#64748B', emoji: '✨' },
];

const BY_ID: Record<string, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
);

export function getCategory(id: string): Category {
  return BY_ID[id] ?? BY_ID.other;
}
