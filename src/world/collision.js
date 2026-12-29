/**
 * Resolves overlap between a circle (player) and an axis-aligned rectangle (wall/station).
 * Returns true if a collision occurred and mutates circle.x / circle.y to push it out.
 */
export function resolveCircleAABB(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));

  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  const distSq = dx * dx + dy * dy;
  const r = circle.radius;

  if (distSq >= r * r) return false;

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const overlap = r - dist;
    circle.x += (dx / dist) * overlap;
    circle.y += (dy / dist) * overlap;
  } else {
    // Circle center is inside the rect; push out along the shallowest axis.
    const left = circle.x - rect.x;
    const right = rect.x + rect.w - circle.x;
    const top = circle.y - rect.y;
    const bottom = rect.y + rect.h - circle.y;
    const min = Math.min(left, right, top, bottom);

    if (min === left) circle.x = rect.x - r;
    else if (min === right) circle.x = rect.x + rect.w + r;
    else if (min === top) circle.y = rect.y - r;
    else circle.y = rect.y + rect.h + r;
  }

  return true;
}

/**
 * Checks if a 2D point lies inside an axis-aligned rectangle.
 */
export function pointInRect(px, py, rect) {
  return (
    px >= rect.x &&
    px <= rect.x + rect.w &&
    py >= rect.y &&
    py <= rect.y + rect.h
  );
}

/**
 * Distance from a point to the closest point on an axis-aligned rectangle.
 */
export function distancePointToRect(px, py, rect) {
  const closestX = Math.max(rect.x, Math.min(px, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(py, rect.y + rect.h));
  return Math.hypot(px - closestX, py - closestY);
}
