// Use a small overscan and clamp old scroll offsets when a search narrows the list.
export function shelfRange(
  count: number,
  top: number,
  viewport: number,
  columns: number,
  height: number,
) {
  const total = Math.ceil(count / columns) * height;
  const y = Math.min(Math.max(0, top), Math.max(0, total - viewport));
  const first = Math.max(0, Math.floor(y / height) - 3) * columns;
  const last = Math.min(
    count,
    (Math.ceil((y + viewport) / height) + 3) * columns,
  );
  return { first, last, total };
}
