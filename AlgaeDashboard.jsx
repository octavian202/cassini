import React, { useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const currentAlgaeLocations = [
  { id: 1, name: 'Bay Bloom A', lat: 29.57, lng: -90.68, intensity: 8, description: 'Dense algae bloom near the bay inlet.' },
  { id: 2, name: 'Coastal Patch B', lat: 29.48, lng: -90.43, intensity: 6, description: 'Moderate concentration along the coast.' },
  { id: 3, name: 'River Mouth C', lat: 29.65, lng: -90.58, intensity: 9, description: 'Strong bloom at the river mouth.' },
  { id: 4, name: 'Offshore Swell D', lat: 29.38, lng: -90.75, intensity: 5, description: 'Fading bloom farther offshore.' },
  { id: 5, name: 'Harbor Edge E', lat: 29.53, lng: -90.32, intensity: 7, description: 'Active bloom along the harbor edge.' },
];

const predictedAlgaeLocations = [
  { id: 1, name: 'Currents Shift A', lat: 29.62, lng: -90.55, intensity: 7, description: 'Currents are carrying algae toward the east bay.' },
  { id: 2, name: 'Shelf Flow B', lat: 29.42, lng: -90.34, intensity: 6, description: 'Southern coastal movement predicted.' },
  { id: 3, name: 'Delta Spread C', lat: 29.70, lng: -90.47, intensity: 8, description: 'Bloom will concentrate near the delta in 48h.' },
  { id: 4, name: 'Open Sea Drift D', lat: 29.50, lng: -90.87, intensity: 4, description: 'Outer swell pushing algae westward.' },
  { id: 5, name: 'Harbor Reach E', lat: 29.58, lng: -90.25, intensity: 9, description: 'High intensity predicted into the harbor.' },
];

const centerPosition = [29.55, -90.55];

const controlStyles = {
  position: 'absolute',
  top: '24px',
  left: '24px',
  right: '24px',
  maxWidth: '380px',
  padding: '24px',
  borderRadius: '28px',
  background: 'rgba(10, 18, 33, 0.84)',
  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.24)',
  backdropFilter: 'blur(18px)',
  color: '#f8fafc',
  zIndex: 1000,
};

const toggleStyles = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  width: '100%',
  gap: '12px',
};

const buttonStyles = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: '130px',
  padding: '12px 18px',
  borderRadius: '999px',
  border: '1px solid rgba(255,255,255,0.08)',
  background: 'rgba(255,255,255,0.08)',
  color: '#f8fafc',
  cursor: 'pointer',
  transition: 'transform 0.2s ease, background 0.2s ease',
};

const mapContainerStyles = {
  height: '100vh',
  width: '100vw',
  position: 'relative',
};

const legendRow = {
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  marginTop: '16px',
};

const legendDot = (color) => ({
  width: '14px',
  height: '14px',
  borderRadius: '999px',
  background: color,
  boxShadow: `0 0 15px ${color}80`,
});

const AlgaeDashboard = () => {
  const [showPrediction, setShowPrediction] = useState(false);

  return (
    <div style={mapContainerStyles}>
      <MapContainer center={centerPosition} zoom={10} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {!showPrediction &&
          currentAlgaeLocations.map((item) => (
            <CircleMarker
              key={item.id}
              center={[item.lat, item.lng]}
              radius={6 + item.intensity * 0.9}
              pathOptions={{ color: '#58d68d', fillColor: '#58d68d', fillOpacity: 0.7, weight: 2 }}
            >
              <Popup>
                <strong>{item.name}</strong>
                <div>{item.description}</div>
                <div>Intensity: {item.intensity}/10</div>
              </Popup>
            </CircleMarker>
          ))}

        {showPrediction &&
          predictedAlgaeLocations.map((item) => (
            <CircleMarker
              key={item.id}
              center={[item.lat, item.lng]}
              radius={6 + item.intensity * 0.9}
              pathOptions={{ color: '#f39c12', fillColor: '#f39c12', fillOpacity: 0.7, weight: 2 }}
            >
              <Popup>
                <strong>{item.name}</strong>
                <div>{item.description}</div>
                <div>Predicted intensity: {item.intensity}/10</div>
              </Popup>
            </CircleMarker>
          ))}

        {showPrediction &&
          currentAlgaeLocations.map((currentPoint) => {
            const predictedPoint = predictedAlgaeLocations.find((next) => next.id === currentPoint.id);
            if (!predictedPoint) return null;
            return (
              <Polyline
                key={`line-${currentPoint.id}`}
                positions={[[currentPoint.lat, currentPoint.lng], [predictedPoint.lat, predictedPoint.lng]]}
                pathOptions={{ color: '#ffb347', dashArray: '8 10', opacity: 0.65, weight: 2 }}
              />
            );
          })}
      </MapContainer>

      <div style={controlStyles}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '20px' }}>
          <div>
            <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.18em', color: '#82cfff' }}>
              Algae Tracking Dashboard
            </div>
            <h1 style={{ margin: '8px 0 0', fontSize: '28px', lineHeight: '1.05', letterSpacing: '-0.04em' }}>
              Ocean Bloom Prediction
            </h1>
          </div>
          <button
            style={buttonStyles}
            onClick={() => setShowPrediction((prev) => !prev)}
            aria-label="Toggle prediction mode"
          >
            {showPrediction ? 'Viewing After' : 'Viewing Before'}
          </button>
        </div>

        <div style={toggleStyles}>
          <span style={{ fontSize: '14px', color: '#cbd5e1' }}>Before</span>
          <label style={{ position: 'relative', display: 'inline-block', width: '60px', height: '34px' }}>
            <input
              type="checkbox"
              checked={showPrediction}
              onChange={(event) => setShowPrediction(event.target.checked)}
              style={{ opacity: 0, width: 0, height: 0 }}
            />
            <span
              style={{
                position: 'absolute',
                cursor: 'pointer',
                inset: 0,
                backgroundColor: showPrediction ? '#ff9f1a' : '#2d3748',
                borderRadius: '999px',
                transition: 'background-color 0.25s ease',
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
                boxShadow: '0 6px 16px rgba(15, 23, 42, 0.24)',
              }}
            />
          </label>
          <span style={{ fontSize: '14px', color: '#cbd5e1' }}>After</span>
        </div>

        <div style={{ marginTop: '22px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div style={{ padding: '16px', borderRadius: '20px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ fontSize: '13px', color: '#94a3b8' }}>Current blooms</div>
            <div style={{ marginTop: '8px', fontSize: '24px', fontWeight: 700 }}>5</div>
          </div>
          <div style={{ padding: '16px', borderRadius: '20px', background: 'rgba(255, 255, 255, 0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ fontSize: '13px', color: '#94a3b8' }}>Prediction horizon</div>
            <div style={{ marginTop: '8px', fontSize: '24px', fontWeight: 700 }}>48h</div>
          </div>
        </div>

        <div style={{ marginTop: '22px', padding: '18px', borderRadius: '22px', background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '14px', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '13px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Environment status</div>
              <div style={{ marginTop: '8px', fontSize: '16px', fontWeight: 600, color: '#e2e8f0' }}>
                {showPrediction ? 'Forecasting active currents' : 'Live bloom monitoring'}
              </div>
            </div>
            <div style={{ padding: '10px 14px', borderRadius: '16px', background: showPrediction ? '#d97706' : '#10b981', color: '#fff', fontWeight: 700 }}>
              {showPrediction ? 'After' : 'Before'}
            </div>
          </div>
          <div style={{ marginTop: '14px', color: '#cbd5e1', fontSize: '14px', lineHeight: '1.7' }}>
            {showPrediction
              ? 'Predicted algae locations are rendered with orange markers and directional currents to help planners track risk zones.'
              : 'Current algae hotspots are shown in green. Use the toggle to project where these blooms will drift in the next 48 hours.'}
          </div>
        </div>

        <div style={legendRow}>
          <div style={legendDot('#58d68d')} />
          <div style={{ fontSize: '13px', color: '#cbd5e1' }}>Current Algae</div>
        </div>
        <div style={legendRow}>
          <div style={legendDot('#f39c12')} />
          <div style={{ fontSize: '13px', color: '#cbd5e1' }}>Predicted Algae</div>
        </div>
      </div>
    </div>
  );
};

export default AlgaeDashboard;
