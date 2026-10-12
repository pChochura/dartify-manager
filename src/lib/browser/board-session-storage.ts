const unlockedKey = (boardId: string) => `dartify_board_unlocked_${boardId}`;
const versionKey = (boardId: string) => `dartify_board_pin_version_${boardId}`;

/** Whether this browser remembers an unlocked station for the given PIN version. */
export function isStationRemembered(boardId: string, pinVersion: number): boolean {
  if (typeof window === 'undefined') return false;
  const stored = localStorage.getItem(versionKey(boardId)) || sessionStorage.getItem(versionKey(boardId));
  if (!stored || Number(stored) !== pinVersion) return false;
  return (
    sessionStorage.getItem(unlockedKey(boardId)) === 'true' ||
    Boolean(localStorage.getItem(unlockedKey(boardId)))
  );
}

export function rememberStation(boardId: string, pinVersion: number): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(unlockedKey(boardId), 'true');
  sessionStorage.setItem(versionKey(boardId), String(pinVersion));
  localStorage.setItem(unlockedKey(boardId), Date.now().toString());
  localStorage.setItem(versionKey(boardId), String(pinVersion));
}

export function forgetStation(boardId: string): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(unlockedKey(boardId));
  sessionStorage.removeItem(versionKey(boardId));
  localStorage.removeItem(unlockedKey(boardId));
  localStorage.removeItem(versionKey(boardId));
}
