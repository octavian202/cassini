import React, { useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const currentAlgaeLocations = [
  { id: 1, name: 'Thermaikos Bloom', lat: 40.50, lng: 22.90, intensity: 8, description: 'Dense algal hotspot along the Thermaikos Gulf.' },
  { id: 2, name: 'Ikaria Patch', lat: 37.64, lng: 26.30, intensity: 6, description: 'Coastal bloom detected near Ikaria island.' },
  { id: 3, name: 'Saronic Reach', lat: 37.90, lng: 23.68, intensity: 9, description: 'Strong bloom near the Saronic Gulf mouth.' },
  { id: 4, name: 'Lesvos Shelf', lat: 39.10, lng: 26.30, intensity: 5, description: 'Fading bloom over the Lesvos continental shelf.' },
  { id: 5, name: 'Rhodes Harbor', lat: 36.44, lng: 28.22, intensity: 7, description: 'Active bloom close to Rhodes harbor entrance.' },
];

const predictedAlgaeLocations = [
  { id: 1, name: 'Aegean Drift A', lat: 40.35, lng: 23.10, intensity: 7, description: 'Currents are pushing algae southeast toward the Aegean corridor.' },
  { id: 2, name: 'Cyclades Flow B', lat: 37.30, lng: 26.35, intensity: 6, description: 'Bloom is predicted to move toward the Cyclades chain.' },
  { id: 3, name: 'Saronic Spread C', lat: 37.80, lng: 23.90, intensity: 8, description: 'Bloom will concentrate near central Saronic waters in 48h.' },
  { id: 4, name: 'Northeast Drift D', lat: 39.30, lng: 26.10, intensity: 4, description: 'Outer flow carries algae toward northeastern Aegean sea lanes.' },
  { id: 5, name: 'Crete Reach E', lat: 35.15, lng: 25.83, intensity: 9, description: 'High intensity predicted near northern Crete.' },
];

const centerPosition = [38.50, 24.50];

const styles = {
  panel: {
    position: 'absolute',
    top: '24px',
    left: '24px',
    right: '24px',
    maxWidth: '420px',
    padding: '26px',
    borderRadius: '30px',
    background: 'rgba(7, 18, 33, 0.86)',
    boxShadow: '0 30px 70px rgba(0,0,0,0.22)',
    backdropFilter: 'blur(18px)',
    color: '#eef2ff',
    zIndex: 1000,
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

function AlgaeDashboard() {
  const [showPrediction, setShowPrediction] = useState(false);

  return (
    <div style={{ width: '100%', height: '100vh', position: 'relative' }}>
      <MapContainer center={centerPosition} zoom={10} scrollWheelZoom style={{ width: '100%', height: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {!showPrediction &&
          currentAlgaeLocations.map((location) => (
            <CircleMarker
              key={location.id}
              center={[location.lat, location.lng]}
              radius={6 + location.intensity * 0.8}
              pathOptions={{ color: '#2dd4bf', fillColor: '#2dd4bf', fillOpacity: 0.7, weight: 2 }}
            >
              <Popup>
                <strong>{location.name}</strong>
                <div>{location.description}</div>
                <div>Intensity: {location.intensity}/10</div>
              </Popup>
            </CircleMarker>
          ))}

        {showPrediction &&
          predictedAlgaeLocations.map((location) => (
            <CircleMarker
              key={location.id}
              center={[location.lat, location.lng]}
              radius={6 + location.intensity * 0.8}
              pathOptions={{ color: '#fb923c', fillColor: '#fb923c', fillOpacity: 0.72, weight: 2 }}
            >
              <Popup>
                <strong>{location.name}</strong>
                <div>{location.description}</div>
                <div>Predicted intensity: {location.intensity}/10</div>
              </Popup>
            </CircleMarker>
          ))}

        {showPrediction &&
          currentAlgaeLocations.map((current) => {
            const target = predictedAlgaeLocations.find((next) => next.id === current.id);
            if (!target) return null;
            return (
              <Polyline
                key={`current-to-predicted-${current.id}`}
                positions={[[current.lat, current.lng], [target.lat, target.lng]]}
                pathOptions={{ color: '#fb923c', dashArray: '8 8', opacity: 0.72, weight: 2 }}
              />
            );
          })}
      </MapContainer>

      <div style={styles.panel}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '18px', marginBottom: '20px' }}>
          <div>
            <div style={{ fontSize: '12px', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#93c5fd' }}>
              Algae Tracking Dashboard
            </div>
            <h1 style={{ margin: '10px 0 0', fontSize: '30px', lineHeight: '1.05' }}>
              Ocean Bloom Prediction
            </h1>
          </div>
          <button style={styles.badge} onClick={() => setShowPrediction((value) => !value)}>
            {showPrediction ? 'After' : 'Before'} Mode
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
          <span style={{ fontSize: '14px', color: '#cbd5e1' }}>Before</span>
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
          <span style={{ fontSize: '14px', color: '#cbd5e1' }}>After</span>
        </div>

        <div style={{ marginTop: '24px', display: 'grid', gap: '12px', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          <div style={styles.statCard}>
            <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.14em', color: '#94a3b8' }}>
              Current blooms
            </div>
            <div style={{ marginTop: '10px', fontSize: '26px', fontWeight: 700 }}>5</div>
          </div>
          <div style={styles.statCard}>
            <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.14em', color: '#94a3b8' }}>
              Prediction horizon
            </div>
            <div style={{ marginTop: '10px', fontSize: '26px', fontWeight: 700 }}>48h</div>
          </div>
        </div>

        <div style={{ marginTop: '22px', ...styles.statCard }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px' }}>
            <div>
              <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#94a3b8' }}>
                Environment status
              </div>
              <div style={{ marginTop: '10px', fontSize: '16px', fontWeight: 700, color: '#e2e8f0' }}>
                {showPrediction ? 'Forecasting active currents' : 'Live bloom monitoring'}
              </div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '16px', background: showPrediction ? '#fb923c' : '#14b8a6', color: '#fff', fontWeight: 700 }}>
              {showPrediction ? 'After' : 'Before'}
            </div>
          </div>
          <p style={{ marginTop: '14px', color: '#cbd5e1', fontSize: '14px', lineHeight: 1.75 }}>
            {showPrediction
              ? 'Orange markers reveal predicted algae drift based on currents and projection modeling.'
              : 'Green markers represent current bloom concentration for immediate monitoring.'}
          </p>
        </div>

        <div style={styles.legendRow}>
          <div style={legendDot('#2dd4bf')} />
          <div style={{ fontSize: '13px', color: '#cbd5e1' }}>Current Algae</div>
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
