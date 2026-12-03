export function newDay(start, regionSize, totalRegions) {
  return { version:1, spatial:{ regionSize, totalRegions }, route:[{ ...start, clock:0 }],
    distance:0, timeline:[], sessions:[], preferences:[], visits:[] };
}

export function record(day, kind, entry) {
  const item = { sequence:day.timeline.length + 1, clock:day.used ?? 0, kind, ...entry };
  day.timeline.push(item);
  return item;
}

export function recordVisit(day, place) {
  day.visits.push(record(day, 'visit', { place:place.id, label:place.name }));
}

export function recordMovement(day, previous, current, regionSize) {
  day.distance += Math.hypot(current.x - previous.x, current.y - previous.y);
  const last = day.route.at(-1);
  const region = point => [Math.floor(point.x / regionSize), Math.floor(point.y / regionSize)].join(',');
  const changedRegion = region(last) !== region(current);
  if (changedRegion || Math.hypot(current.x - last.x, current.y - last.y) >= 12) {
    day.route.push(record(day, 'move', { x:Math.round(current.x), y:Math.round(current.y), region:region(current) }));
  }
}
