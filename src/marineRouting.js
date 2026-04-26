// marineRouting.js
// Modular marine pathfinding and visualization helpers for area-aware algae patch routing.

/**
 * @typedef {{lat:number,lng:number}} BoatLocation
 * @typedef {{lat:number,lng:number,radius_meters:number,density_index:number}} AlgaePatch
 * @typedef {{draft:number,fuelPrice:number,maxWaveHeight:number}} BoatProfile
 * @typedef {{windSpeed:number,windDir:number,waveHeight:number,currentSpeed:number,currentDir:number,depth:number}} EnvCell
 * @typedef {{bounds:{minLat:number,maxLat:number,minLng:number,maxLng:number},rows:number,cols:number,cellSizeMeters:number,cells:EnvCell[]}} EnvGrid
 * @typedef {{lat:number,lng:number,row:number,col:number}} GridNode
 */

const R_EARTH = 6371000;

export function haversineDistance(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const c = 2 * Math.asin(Math.min(1, Math.sqrt(sinHalfLat * sinHalfLat + Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng)));
  return R_EARTH * c;
}

export function bearingDegrees(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function destinationPoint(origin, bearing, distanceMeters) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const lat1 = toRad(origin.lat);
  const lng1 = toRad(origin.lng);
  const brng = toRad(bearing);
  const angularDistance = distanceMeters / R_EARTH;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angularDistance) +
      Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(brng)
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angularDistance) * Math.cos(lat1),
      Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2)
    );

  return { lat: toDeg(lat2), lng: ((toDeg(lng2) + 540) % 360) - 180 };
}

export function angularDifference(a, b) {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function linearInterp(value, min, max) {
  if (value <= min) return 0;
  if (value >= max) return 1;
  return (value - min) / (max - min);
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function estimatePatchMassTons(patch) {
  const areaMeters = Math.PI * patch.radius_meters * patch.radius_meters;
  const massTons = areaMeters * patch.density_index * 0.00001;
  return Math.max(8, Math.round(massTons));
}

export function buildGridNodes(envGrid) {
  const nodes = [];
  const latStep = (envGrid.bounds.maxLat - envGrid.bounds.minLat) / (envGrid.rows - 1);
  const lngStep = (envGrid.bounds.maxLng - envGrid.bounds.minLng) / (envGrid.cols - 1);

  for (let r = 0; r < envGrid.rows; r += 1) {
    for (let c = 0; c < envGrid.cols; c += 1) {
      nodes.push({
        row: r,
        col: c,
        lat: envGrid.bounds.minLat + r * latStep,
        lng: envGrid.bounds.minLng + c * lngStep,
      });
    }
  }

  return nodes;
}

export function cellFromNode(node, envGrid) {
  const idx = node.row * envGrid.cols + node.col;
  return envGrid.cells[idx];
}

export function getNeighborNodes(node, envGrid) {
  const directions = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  return directions
    .map(([dr, dc]) => ({ row: node.row + dr, col: node.col + dc }))
    .filter((neighbor) => neighbor.row >= 0 && neighbor.row < envGrid.rows && neighbor.col >= 0 && neighbor.col < envGrid.cols)
    .map((neighbor) => ({
      row: neighbor.row,
      col: neighbor.col,
      lat: envGrid.bounds.minLat + neighbor.row * ((envGrid.bounds.maxLat - envGrid.bounds.minLat) / (envGrid.rows - 1)),
      lng: envGrid.bounds.minLng + neighbor.col * ((envGrid.bounds.maxLng - envGrid.bounds.minLng) / (envGrid.cols - 1)),
    }));
}

export function getEnvCellForLocation(location, envGrid) {
  const latFrac = (location.lat - envGrid.bounds.minLat) / (envGrid.bounds.maxLat - envGrid.bounds.minLat);
  const lngFrac = (location.lng - envGrid.bounds.minLng) / (envGrid.bounds.maxLng - envGrid.bounds.minLng);
  const row = clamp(Math.round(latFrac * (envGrid.rows - 1)), 0, envGrid.rows - 1);
  const col = clamp(Math.round(lngFrac * (envGrid.cols - 1)), 0, envGrid.cols - 1);
  return envGrid.cells[row * envGrid.cols + col];
}

export function isInsidePatch(location, patch, bufferMeters = 0) {
  const distance = haversineDistance(location, { lat: patch.lat, lng: patch.lng });
  return distance <= patch.radius_meters + bufferMeters;
}

export function computePatchBuffer(patch, envGrid, profile, options = {}) {
  const patchCell = getEnvCellForLocation({ lat: patch.lat, lng: patch.lng }, envGrid);
  const wavePenalty = Math.max(0, patchCell.waveHeight - profile.maxWaveHeight);
  const windPenalty = Math.max(0, patchCell.windSpeed - (options.favorableWindThreshold || 6));
  const currentPenalty = Math.max(0, patchCell.currentSpeed - (options.favorableCurrentThreshold || 1.2));
  const extra = wavePenalty * 50 + windPenalty * 20 + currentPenalty * 30;
  return patch.radius_meters + Math.max(options.minBuffer || 0, Math.min(options.maxBuffer || 500, extra));
}

export function computeResistancePenalty(segmentDistance, segmentHeading, envCell, profile) {
  const windAlignment = angularDifference(segmentHeading, (envCell.windDir + 180) % 360);
  const currentAlignment = angularDifference(segmentHeading, (envCell.currentDir + 180) % 360);
  const windFactor = 1 - Math.cos((windAlignment * Math.PI) / 180) * 0.5;
  const currentFactor = 1 - Math.cos((currentAlignment * Math.PI) / 180) * 0.6;
  const waveFactor = envCell.waveHeight > profile.maxWaveHeight ? 1.5 : 1 + envCell.waveHeight / Math.max(profile.maxWaveHeight, 1);
  const depthFactor = envCell.depth < profile.draft * 1.2 ? 2 : 1;
  return segmentDistance * (0.2 + 0.6 * windFactor + 0.5 * currentFactor) * waveFactor * depthFactor;
}

export function computeSegmentCost(start, end, envCell, profile, options = {}) {
  const distance = haversineDistance(start, end);
  const heading = bearingDegrees(start, end);
  const fuelCost = distance * profile.fuelPrice * (options.fuelMultiplier || 1);
  const resistance = computeResistancePenalty(distance, heading, envCell, profile);
  return fuelCost + resistance;
}

export function computeProfitabilityScore(segmentDistance, segmentCost, patchDensity) {
  const densityBonus = patchDensity / 10;
  const score = Math.max(0, (densityBonus * segmentDistance) / (segmentCost + 1));
  return clamp(score, 0, 1);
}

function nodeId(node) {
  return `${node.row}:${node.col}`;
}

export function areaAwareAStar(startLocation, patch, envGrid, profile, options = {}) {
  const startNode = nearestGridNode(startLocation, envGrid);
  const goalBuffer = computePatchBuffer(patch, envGrid, profile, options);

  const openSet = new Map();
  const cameFrom = new Map();
  const gScore = new Map();
  const fScore = new Map();

  const startKey = nodeId(startNode);
  gScore.set(startKey, 0);
  fScore.set(startKey, heuristicDistanceToPatch(startNode, patch, goalBuffer));
  openSet.set(startKey, { node: startNode, f: fScore.get(startKey) });

  const scoreComparator = (a, b) => a.f - b.f;

  while (openSet.size > 0) {
    const currentEntry = [...openSet.values()].sort(scoreComparator)[0];
    const currentKey = nodeId(currentEntry.node);
    const current = currentEntry.node;
    openSet.delete(currentKey);

    if (isInsidePatch(current, patch, goalBuffer)) {
      return reconstructPath(cameFrom, current);
    }

    const neighbors = getNeighborNodes(current, envGrid);
    for (const neighbor of neighbors) {
      const neighborKey = nodeId(neighbor);
      const envCell = cellFromNode(neighbor, envGrid);
      const tentativeG = gScore.get(currentKey) + computeSegmentCost(current, neighbor, envCell, profile, options);
      if (tentativeG < (gScore.get(neighborKey) ?? Infinity)) {
        cameFrom.set(neighborKey, current);
        gScore.set(neighborKey, tentativeG);
        const heuristic = heuristicDistanceToPatch(neighbor, patch, goalBuffer);
        fScore.set(neighborKey, tentativeG + heuristic);
        if (!openSet.has(neighborKey)) {
          openSet.set(neighborKey, { node: neighbor, f: fScore.get(neighborKey) });
        } else {
          openSet.get(neighborKey).f = fScore.get(neighborKey);
        }
      }
    }
  }

  return null;
}

export function nearestGridNode(location, envGrid) {
  const latStep = (envGrid.bounds.maxLat - envGrid.bounds.minLat) / (envGrid.rows - 1);
  const lngStep = (envGrid.bounds.maxLng - envGrid.bounds.minLng) / (envGrid.cols - 1);
  const row = clamp(Math.round((location.lat - envGrid.bounds.minLat) / latStep), 0, envGrid.rows - 1);
  const col = clamp(Math.round((location.lng - envGrid.bounds.minLng) / lngStep), 0, envGrid.cols - 1);
  return {
    row,
    col,
    lat: envGrid.bounds.minLat + row * latStep,
    lng: envGrid.bounds.minLng + col * lngStep,
  };
}

export function heuristicDistanceToPatch(node, patch, bufferMeters) {
  const nodeLocation = { lat: node.lat, lng: node.lng };
  const distance = haversineDistance(nodeLocation, { lat: patch.lat, lng: patch.lng });
  return Math.max(0, distance - bufferMeters);
}

export function computePatchEntryPoint(startLocation, patch) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const earthRadius = R_EARTH;
  const bearing = bearingDegrees(patch, startLocation);
  const angularDistance = patch.radius_meters / earthRadius;
  const lat1 = toRad(patch.lat);
  const lng1 = toRad(patch.lng);
  const brng = toRad(bearing);

  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angularDistance) + Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(brng));
  const lng2 = lng1 + Math.atan2(
    Math.sin(brng) * Math.sin(angularDistance) * Math.cos(lat1),
    Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2)
  );

  return { lat: toDeg(lat2), lng: (toDeg(lng2) + 540) % 360 - 180 };
}

function reconstructPath(cameFrom, current) {
  const path = [{ lat: current.lat, lng: current.lng }];
  let currentKey = nodeId(current);
  while (cameFrom.has(currentKey)) {
    const parent = cameFrom.get(currentKey);
    path.unshift({ lat: parent.lat, lng: parent.lng });
    currentKey = nodeId(parent);
  }
  return path;
}

export function buildRouteSegments(path, envGrid, patchDensity, profile) {
  return path.slice(1).map((point, index) => {
    const previous = path[index];
    const segmentDistance = haversineDistance(previous, point);
    const cell = getEnvCellForLocation(previous, envGrid);
    const segmentCost = computeSegmentCost(previous, point, cell, profile);
    const profitability = computeProfitabilityScore(segmentDistance, segmentCost, patchDensity);
    return { previous, point, segmentDistance, segmentCost, profitability };
  });
}

export function interpolateRouteColor(score) {
  const r = Math.round(255 * (1 - score));
  const g = Math.round(220 * score + 30 * (1 - score));
  const b = Math.round(50 * (1 - score));
  return `rgb(${r}, ${g}, ${b})`;
}

export function buildLeafletRouteLayers(path, envGrid, patchDensity, profile) {
  const segments = buildRouteSegments(path, envGrid, patchDensity, profile);
  return segments.map((segment, idx) => ({
    positions: [segment.previous, segment.point],
    color: interpolateRouteColor(segment.profitability),
    weight: 4,
    opacity: 0.88,
    key: `route-segment-${idx}`,
    metadata: {
      distance: segment.segmentDistance,
      cost: segment.segmentCost,
      profitability: segment.profitability,
    },
  }));
}

export function buildAlgaePatchLayer(patch, options = {}) {
  return {
    center: { lat: patch.lat, lng: patch.lng },
    radius: patch.radius_meters,
    color: options.borderColor || '#1e40af',
    fillColor: options.fillColor || '#0ea5e9',
    fillOpacity: clamp(patch.density_index / 10, 0.15, 0.55),
    weight: options.weight || 2,
    key: `patch-${patch.lat}-${patch.lng}`,
    metadata: {
      density_index: patch.density_index,
    },
  };
}

export function getLeafletPatchCircleOptions(patch) {
  return {
    center: [patch.lat, patch.lng],
    radius: patch.radius_meters,
    pathOptions: {
      color: '#0ea5e9',
      fillColor: '#38bdf8',
      fillOpacity: clamp(patch.density_index / 10, 0.2, 0.5),
      weight: 2,
    },
  };
}

export function getLeafletRouteSegmentOptions(segment) {
  return {
    positions: [segment.previous, segment.point],
    pathOptions: {
      color: interpolateRouteColor(segment.profitability),
      weight: 4,
      opacity: 0.92,
    },
  };
}
