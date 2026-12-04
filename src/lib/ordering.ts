// The homepage shows up to eight pinned projects in one compact list.
export const MAX_PINNED_PROJECTS = 8;
export const MAX_PINNED_POSTS = 6;
export const MAX_PINNED_RECOGNITIONS = 12;
export const MAX_NOW_LINKS = 4;

export function canPinProject(existingPinned: number) {
  return existingPinned < MAX_PINNED_PROJECTS;
}

export function canPinPost(existingPinned: number) {
  return existingPinned < MAX_PINNED_POSTS;
}

export function canPinRecognition(existingPinned: number) {
  return existingPinned < MAX_PINNED_RECOGNITIONS;
}

export function canAddNowLink(existingLinks: number) {
  return existingLinks < MAX_NOW_LINKS;
}

// Position decides the tier, nothing on the project itself: the list has
// already been sorted by pin time when it gets here.
// What the admin prints beside a pinned row. Rank is a rendering of pin order,
// never a stored number — which is what makes two #1s or a gap at #3
// impossible, the failure mode the old display_order integers had.
export function pinRank<T extends { pinnedAt: Date | null }>(
  items: T[],
  item: T,
) {
  const pinned = items
    .filter((entry) => entry.pinnedAt)
    .sort((a, b) => b.pinnedAt!.getTime() - a.pinnedAt!.getTime());
  const at = pinned.indexOf(item);
  return at === -1 ? null : at + 1;
}

export function byDisplayOrder<T extends { displayOrder: number }>(a: T, b: T) {
  return a.displayOrder - b.displayOrder;
}
