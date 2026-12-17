export const rankOrder = ["master", "grandmaster", "epic", "legend", "mythic", "mythical-honor", "mythical-glory", "mythical-immortal"] as const;
export type RankSlug = (typeof rankOrder)[number];
export type RankPosition = { rank: RankSlug; division: number; stars: number };
export type JokiRate = { slug: string; name: string; price: number; minimum: number; active: boolean };

const divisions: Partial<Record<RankSlug, { count: number; size: number }>> = {
  master: { count: 4, size: 4 }, grandmaster: { count: 5, size: 5 },
  epic: { count: 5, size: 5 }, legend: { count: 5, size: 5 },
};
const starts: Record<RankSlug, number> = {
  master: 0, grandmaster: 20, epic: 50, legend: 80, mythic: 110,
  "mythical-honor": 135, "mythical-glory": 160, "mythical-immortal": 210,
};

export function rankPosition(value: RankPosition): number | null {
  if (!rankOrder.includes(value.rank) || !Number.isSafeInteger(value.stars)) return null;
  const group = divisions[value.rank];
  if (group) {
    if (!Number.isSafeInteger(value.division) || value.division < 1 || value.division > group.count || value.stars < 0 || value.stars > group.size) return null;
    return starts[value.rank] + (group.count - value.division) * (group.size + 1) + value.stars;
  }
  const limit = value.rank === "mythic" ? 24 : value.rank === "mythical-honor" ? 49 : value.rank === "mythical-glory" ? 99 : 999999;
  const floor = value.rank === "mythic" ? 0 : value.rank === "mythical-honor" ? 25 : value.rank === "mythical-glory" ? 50 : 100;
  return value.division === 0 && value.stars >= floor && value.stars <= limit ? starts[value.rank] + value.stars - floor : null;
}

export function quoteJoki(position: RankPosition, stars: number, rates: JokiRate[]) {
  const start = rankPosition(position);
  if (start === null || !Number.isSafeInteger(stars) || stars < 1 || stars > 500) return null;
  const lines: { slug: RankSlug; name: string; count: number; price: number; subtotal: number }[] = [];
  for (let i = start; i < start + stars; i++) {
    const slug = [...rankOrder].reverse().find(rank => i >= starts[rank])!;
    const rate = rates.find(item => item.slug === slug);
    if (!rate || !Number.isSafeInteger(rate.price) || rate.price < 1) return null;
    const line = lines[lines.length - 1];
    if (line?.slug === slug) { line.count++; line.subtotal += rate.price; }
    else lines.push({ slug, name: rate.name, count: 1, price: rate.price, subtotal: rate.price });
  }
  return { lines, total: lines.reduce((sum, line) => sum + line.subtotal, 0) };
}

export function jokiTarget(position: RankPosition, added: number): RankPosition | null {
  const start = rankPosition(position);
  if (start === null || !Number.isSafeInteger(added) || added < 0) return null;
  const end = start + added;
  const rank = [...rankOrder].reverse().find(item => end >= starts[item])!;
  const group = divisions[rank];
  if (!group) {
    const floor = rank === "mythic" ? 0 : rank === "mythical-honor" ? 25 : rank === "mythical-glory" ? 50 : 100;
    return { rank, division: 0, stars: floor + end - starts[rank] };
  }
  const offset = end - starts[rank] + (rank !== position.rank ? 1 : 0);
  return { rank, division: group.count - Math.floor(offset / (group.size + 1)), stars: offset % (group.size + 1) };
}
