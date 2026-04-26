import React from 'react';
import { MapContainer, TileLayer, Circle, CircleMarker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import {
  areaAwareAStar,
  buildRouteSegments,
  interpolateRouteColor,
  computePatchEntryPoint,
  estimatePatchMassTons,
  haversineDistance,
} from './marineRouting';

const rawCurrentAlgaeLocations = [
  { id: 1, name: 'Piraeus Channel', lat: 37.7355, lng: 23.6425, radius_meters: 750, density_index: 8, intensity: 8, description: 'Dense algae bloom just offshore of Port Piraeus.' },
  { id: 2, name: 'Salamis Bay', lat: 37.7980, lng: 23.5050, radius_meters: 900, density_index: 6, intensity: 6, description: 'Offshore patch in Salamis Bay waters.' },
  { id: 3, name: 'Aegina Passage', lat: 37.6400, lng: 23.5720, radius_meters: 1100, density_index: 9, intensity: 9, description: 'Bloom drifting through the Aegina channel portion of the Saronic Gulf.' },
  { id: 4, name: 'Vouliagmeni Shelf', lat: 37.7850, lng: 23.7900, radius_meters: 650, density_index: 5, intensity: 5, description: 'Shallow shelf bloom in the southern Saronic Gulf.' },
  { id: 5, name: 'Lavrio Cove', lat: 37.7600, lng: 23.7300, radius_meters: 820, density_index: 7, intensity: 7, description: 'Patch off the coast near Lavrio, in deep water.' },
];

const currentAlgaeLocations = rawCurrentAlgaeLocations.map((patch) => ({
  ...patch,
  mass_tons: estimatePatchMassTons(patch),
}));

const rawPredictedAlgaeLocations = [
  { id: 1, name: 'Piraeus Channel', lat: 37.6655, lng: 23.6600, radius_meters: 920, density_index: 7, intensity: 7, description: 'Predicted patch in open Saronic water.' },
  { id: 2, name: 'Lavrio Cove', lat: 37.8400, lng: 23.7050, radius_meters: 780, density_index: 6, intensity: 6, description: 'Predicted patch near Anavyssos coastal drift.' },
  { id: 3, name: 'Aegina Passage', lat: 37.7900, lng: 23.6700, radius_meters: 1150, density_index: 8, intensity: 8, description: 'Predicted patch in the eastern Saronic Gulf.' },
  { id: 4, name: 'Vouliagmeni Shelf', lat: 37.7050, lng: 23.8600, radius_meters: 640, density_index: 4, intensity: 4, description: 'Predicted patch along the open lane.' },
  { id: 5, name: 'Salamis Bay', lat: 37.8080, lng: 23.3950, radius_meters: 1010, density_index: 9, intensity: 9, description: 'Predicted spread toward Salamis waters.' },
];

const predictedAlgaeLocations = rawPredictedAlgaeLocations.map((patch) => ({
  ...patch,
  mass_tons: estimatePatchMassTons(patch),
}));

const fixedUserLocation = [37.94, 23.64];
const centerPosition = fixedUserLocation;

function clampValue(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const styles = {
  panel: {
    position: 'absolute',
    top: '24px',
    left: '24px',
    maxWidth: '420px',
    padding: '22px',
    borderRadius: '30px',
    background: 'rgba(7, 18, 33, 0.86)',
    boxShadow: '0 30px 70px rgba(0,0,0,0.22)',
    backdropFilter: 'blur(18px)',
    color: '#eef2ff',
    zIndex: 1000,
    maxHeight: 'calc(100vh - 48px)',
    overflowY: 'auto',
  },
  badge: {
    minWidth: '120px',
    padding: '12px 18px',
    borderRadius: '999px',
    border: '1px solid rgba(255,255,255,0.12)',
    background: 'rgba(255,255,255,0.05)',
    color: '#f8fafc',
    fontWeight: 700,
    cursor: 'pointer',
  },
  statCard: {
    padding: '18px',
    borderRadius: '22px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
  },
  legendRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginTop: '16px',
  },
};

const legendDot = (color) => ({
  width: '14px',
  height: '14px',
  borderRadius: '999px',
  background: color,
  boxShadow: `0 0 18px ${color}80`,
});

const boatProfile = {
  draft: 4,
  fuelPrice: 0.0025,
  maxWaveHeight: 1.8,
};

const envGrid = createDefaultEnvGrid({
  bounds: { minLat: 37.68, maxLat: 38.04, minLng: 23.38, maxLng: 24.18 },
  rows: 18,
  cols: 20,
});

function createDefaultEnvGrid({ bounds, rows, cols }) {
  const cells = Array.from({ length: rows * cols }, (_, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const baseWave = 0.5 + (row * 0.04) + ((col % 4) * 0.05);
    const baseWind = 4.2 + ((row + col) % 5) * 0.22;
    const baseCurrent = 0.8 + ((row + col) % 4) * 0.11;
    const depth = 16 - row * 0.25 + (col % 3) * 0.15;
    return {
      windSpeed: Math.min(9, baseWind),
      windDir: 220 + ((row * 13 + col * 7) % 120),
      waveHeight: Math.min(2.5, baseWave),
      currentSpeed: Math.min(1.8, baseCurrent),
      currentDir: 240 + ((row * 11 + col * 5) % 120),
      depth: Math.max(4, depth),
    };
  });
  return { bounds, rows, cols, cellSizeMeters: 500, cells };
}

function getPatchOpacity(densityIndex) {
  return Math.max(0.18, Math.min(0.5, densityIndex / 10));
}

function getPatchWeight(origin, patch, remainingMass) {
  const distance = haversineDistance(origin, { lat: patch.lat, lng: patch.lng });
  const effectiveMass = Math.min(patch.mass_tons, remainingMass);
  return (effectiveMass * (1 + patch.density_index / 10)) / (distance + 2500);
}

function selectPatchSequence(origin, patches, desiredMassTons) {
  let remainingMass = Math.max(0, desiredMassTons);
  const selected = [];
  let currentLocation = origin;
  const candidates = [...patches];

  while (remainingMass > 0 && candidates.length > 0) {
    candidates.sort((a, b) => getPatchWeight(currentLocation, b, remainingMass) - getPatchWeight(currentLocation, a, remainingMass));
    const nextPatch = candidates.shift();
    const collectedMass = Math.min(nextPatch.mass_tons, remainingMass);
    selected.push({ patch: nextPatch, collectedMass });
    remainingMass -= collectedMass;
    currentLocation = { lat: nextPatch.lat, lng: nextPatch.lng };
  }

  return selected;
}

function buildCollectionRoute(startLocation, sequence, envGrid, profile, options) {
  let currentLocation = startLocation;
  return sequence.map((entry) => {
    const patch = entry.patch;
    const computed = areaAwareAStar(currentLocation, patch, envGrid, profile, options);
    const path = computed && computed.length > 1 ? computed : [currentLocation, computePatchEntryPoint(currentLocation, patch)];
    currentLocation = { lat: patch.lat, lng: patch.lng };
    return path;
  });
}

function AlgaeDashboard() {
  const [showPrediction, setShowPrediction] = React.useState(false);
  const [desiredMass, setDesiredMass] = React.useState(180);
  const [startDate, setStartDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = React.useState('08:00');
  const userLocation = { lat: fixedUserLocation[0], lng: fixedUserLocation[1] };
  const availablePatches = showPrediction ? predictedAlgaeLocations : currentAlgaeLocations;

  const selectedPatches = React.useMemo(
    () => selectPatchSequence(userLocation, availablePatches, desiredMass),
    [showPrediction, desiredMass, availablePatches]
  );

  const selectedMass = selectedPatches.reduce((sum, entry) => sum + entry.collectedMass, 0);
  const totalAvailableMass = availablePatches.reduce((sum, patch) => sum + patch.mass_tons, 0);
  const activePatch = selectedPatches[0]?.patch || availablePatches[0];

  const collectionRoutes = React.useMemo(
    () => buildCollectionRoute(userLocation, selectedPatches, envGrid, boatProfile, {
      favorableWindThreshold: 6,
      favorableCurrentThreshold: 1.2,
      minBuffer: 100,
      maxBuffer: 420,
    }),
    [selectedPatches]
  );

  const routeSegments = collectionRoutes.flatMap((path, idx) =>
    path.length > 1 ? buildRouteSegments(path, envGrid, selectedPatches[idx]?.patch.density_index || 6, boatProfile) : []
  );

  return (
    <div style={{ width: '100%', height: '100vh', position: 'relative' }}>
      <MapContainer
        center={centerPosition}
        zoom={10}
        scrollWheelZoom
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {(showPrediction ? predictedAlgaeLocations : currentAlgaeLocations).map((patch) => (
          <Circle
            key={patch.id}
            center={[patch.lat, patch.lng]}
            radius={patch.radius_meters}
            pathOptions={{
              color: showPrediction ? '#fb923c' : '#2dd4bf',
              fillColor: showPrediction ? '#fb923c' : '#2dd4bf',
              fillOpacity: getPatchOpacity(patch.density_index),
              weight: 2,
            }}
          >
            <Popup>
              <strong>{patch.name}</strong>
              <div>{patch.description}</div>
              <div>Radius: {patch.radius_meters} m</div>
              <div>Density: {patch.density_index}/10</div>
              <div>Mass: {patch.mass_tons} t</div>
            </Popup>
          </Circle>
        ))}

        {routeSegments.map((segment, idx) => (
          <Polyline
            key={`route-segment-${idx}`}
            positions={[segment.previous, segment.point]}
            pathOptions={{
              color: interpolateRouteColor(segment.profitability),
              weight: 4,
              opacity: 0.88,
            }}
          />
        ))}

        <CircleMarker
          center={[userLocation.lat, userLocation.lng]}
          radius={12}
          pathOptions={{ color: '#60a5fa', fillColor: '#60a5fa', fillOpacity: 0.9, weight: 2 }}
        >
          <Popup>
            <strong>Barcă</strong>
            <div>Port Pireu</div>
            <div>{userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)}</div>
          </Popup>
        </CircleMarker>
        <Circle
          center={[userLocation.lat, userLocation.lng]}
          radius={650}
          pathOptions={{ color: '#60a5fa', fillColor: '#60a5fa', fillOpacity: 0.18, weight: 2 }}
        />
      </MapContainer>

      <div style={styles.panel}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '18px', marginBottom: '20px' }}>
          <div>
            <h1 style={{ margin: '10px 0 0', fontSize: '30px', lineHeight: '1.05' }}>
              AlgaRoute
            </h1>
          </div>
          <button style={styles.badge} onClick={() => setShowPrediction((value) => !value)}>
            {showPrediction ? 'Predicted' : 'Live'} Mode
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
          <span style={{ fontSize: '14px', color: '#cbd5e1' }}>Live</span>
          <label style={{ position: 'relative', display: 'inline-block', width: '62px', height: '34px' }}>
            <input
              type="checkbox"
              checked={showPrediction}
              onChange={(event) => setShowPrediction(event.target.checked)}
              style={{ opacity: 0, width: 0, height: 0 }}
            />
            <span
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '999px',
                background: showPrediction ? '#fb923c' : '#334155',
                transition: 'background 0.25s ease',
              }}
            />
            <span
              style={{
                position: 'absolute',
                top: '4px',
                left: showPrediction ? '32px' : '4px',
                width: '26px',
                height: '26px',
                borderRadius: '50%',
                background: '#f8fafc',
                transition: 'left 0.25s ease',
                boxShadow: '0 10px 18px rgba(15, 23, 42, 0.24)',
              }}
            />
          </label>
          <span style={{ fontSize: '14px', color: '#cbd5e1' }}>Predicted</span>
        </div>

        <div style={{ marginTop: '18px', ...styles.statCard }}>
          <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#94a3b8' }}>
            Requested collection mass
          </div>
          <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <input
              type="number"
              min="0"
              step="10"
              value={desiredMass}
              onChange={(event) => setDesiredMass(Math.max(0, Number(event.target.value) || 0))}
              style={{ width: '100%', padding: '10px 14px', borderRadius: '16px', border: '1px solid rgba(148, 163, 184, 0.4)', background: 'rgba(15, 23, 42, 0.95)', color: '#e2e8f0' }}
            />
            <span style={{ fontSize: '14px', color: '#cbd5e1' }}>t</span>
          </div>
          <p style={{ marginTop: '10px', color: '#cbd5e1', fontSize: '14px', lineHeight: 1.75 }}>
            
          </p>
        </div>

        <div style={{ marginTop: '18px', ...styles.statCard }}>
          <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#94a3b8' }}>
            Journey start
          </div>
          <div style={{ marginTop: '10px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              style={{ width: '100%', padding: '10px 14px', borderRadius: '16px', border: '1px solid rgba(148, 163, 184, 0.4)', background: 'rgba(15, 23, 42, 0.95)', color: '#e2e8f0' }}
            />
            <input
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              style={{ width: '100%', padding: '10px 14px', borderRadius: '16px', border: '1px solid rgba(148, 163, 184, 0.4)', background: 'rgba(15, 23, 42, 0.95)', color: '#e2e8f0' }}
            />
          </div>
          <p style={{ marginTop: '10px', color: '#cbd5e1', fontSize: '14px', lineHeight: 1.75 }}>
             
          </p>
        </div>

        <div style={{ marginTop: '18px', ...styles.statCard }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <div>
              <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#94a3b8' }}>
                Collection plan
              </div>
              <div style={{ marginTop: '10px', fontSize: '16px', fontWeight: 700, color: '#e2e8f0' }}>
                {selectedPatches.length} patch{selectedPatches.length === 1 ? '' : 'es'} selected
              </div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '16px', background: selectedMass >= desiredMass ? '#34d399' : '#f97316', color: '#fff', fontWeight: 700 }}>
              {selectedMass}/{desiredMass} t
            </div>
          </div>
          <p style={{ marginTop: '12px', color: selectedMass >= desiredMass ? '#cbd5e1' : '#fecaca', fontSize: '14px', lineHeight: 1.75 }}>
            {selectedMass >= desiredMass
              ? 'The route covers:'
              : `Masa totală disponibilă este ${totalAvailableMass} t; nu poate fi îndeplinită complet.`}
          </p>
          <ol style={{ marginTop: '14px', paddingLeft: '18px', color: '#e2e8f0', fontSize: '14px', lineHeight: 1.75 }}>
            {selectedPatches.length > 0 ? selectedPatches.map((entry, idx) => (
              <li key={entry.patch.id}>
                {entry.patch.name} — {entry.collectedMass} t collected of {entry.patch.mass_tons} t
              </li>
            )) : <li>Nicio selecție de patch-uri</li>}
          </ol>
        </div>

        <div style={{ marginTop: '18px', ...styles.statCard }}>
          <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#94a3b8' }}>
            Active patch route
          </div>
          <div style={{ marginTop: '10px', fontSize: '16px', fontWeight: 700, color: '#e2e8f0' }}>
            {activePatch.name}
          </div>
          <p style={{ marginTop: '10px', color: '#cbd5e1', fontSize: '14px', lineHeight: 1.75 }}>
            
          </p>
        </div>

        
        <div style={{ marginTop: '22px', ...styles.statCard }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px' }}>
            <div>
              <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#94a3b8' }}>
                Destination
              </div>
              <div style={{ marginTop: '10px', fontSize: '16px', fontWeight: 700, color: '#e2e8f0' }}>
                {showPrediction ? 'Predicted patch entry' : 'Live patch entry'}
              </div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '16px', background: showPrediction ? '#fb923c' : '#14b8a6', color: '#fff', fontWeight: 700 }}>
              {showPrediction ? 'Predicted' : 'Live'}
            </div>
          </div>
          <p style={{ marginTop: '14px', color: '#cbd5e1', fontSize: '14px', lineHeight: 1.75 }}>
            {showPrediction
              ? 'Calculated route to the predicted patch on the water.'
              : 'Calculated route to the current patch on the water.'}
          </p>
        </div>

        <div style={styles.legendRow}>
          <div style={legendDot('#2dd4bf')} />
          <div style={{ fontSize: '13px', color: '#cbd5e1' }}>Live Algae</div>
        </div>
        <div style={styles.legendRow}>
          <div style={legendDot('#fb923c')} />
          <div style={{ fontSize: '13px', color: '#cbd5e1' }}>Predicted Algae</div>
        </div>
      </div>
    </div>
  );
}

export default AlgaeDashboard;
