(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  function findPath(grid, sx, sy, tx, ty) {
    if (!grid.isInside(sx, sy) || !grid.isInside(tx, ty)) return null;
    if (sx === tx && sy === ty) return [{ x: tx, y: ty }];
    if (!grid.isWalkable(tx, ty)) return null;

    const key = (x, y) => x + ',' + y;
    const open = [{ x: sx, y: sy, g: 0, f: Math.abs(tx - sx) + Math.abs(ty - sy) }];
    const cameFrom = {};
    const gScore = { [key(sx, sy)]: 0 };
    const closed = new Set();

    const dirs = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 }
    ];

    while (open.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].f < open[bestIdx].f) bestIdx = i;
      }
      const current = open.splice(bestIdx, 1)[0];
      const cKey = key(current.x, current.y);

      if (current.x === tx && current.y === ty) {
        const path = [];
        let k = cKey;
        while (k && k !== key(sx, sy)) {
          const parts = k.split(',');
          path.unshift({ x: Number(parts[0]), y: Number(parts[1]) });
          k = cameFrom[k];
        }
        return path;
      }

      closed.add(cKey);

      for (const d of dirs) {
        const nx = current.x + d.dx;
        const ny = current.y + d.dy;
        const nKey = key(nx, ny);
        if (closed.has(nKey)) continue;
        if (!grid.isWalkable(nx, ny)) continue;

        const tentativeG = current.g + 1;
        if (gScore[nKey] === undefined || tentativeG < gScore[nKey]) {
          cameFrom[nKey] = cKey;
          gScore[nKey] = tentativeG;
          const h = Math.abs(tx - nx) + Math.abs(ty - ny);
          const existing = open.find((o) => o.x === nx && o.y === ny);
          if (existing) {
            existing.g = tentativeG;
            existing.f = tentativeG + h;
          } else {
            open.push({ x: nx, y: ny, g: tentativeG, f: tentativeG + h });
          }
        }
      }
    }

    return null;
  }

  PetShop.findPath = findPath;
})(window);
