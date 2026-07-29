import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const BUS_ICON = L.divIcon({
  html: '<div class="live-bus-marker">🚌</div>',
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

function Recenter({ latitude, longitude }) {
  const map = useMap();
  useEffect(() => {
    map.setView([latitude, longitude]);
  }, [map, latitude, longitude]);
  return null;
}

// Shared by the parent live-transport view and the admin Live Fleet page —
// one small Leaflet wrapper instead of duplicating map setup in both places.
export function LiveBusMap({ latitude, longitude, label }) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) return null;

  return (
    <div className="live-bus-map">
      <MapContainer center={[latitude, longitude]} zoom={15} scrollWheelZoom={false} style={{ height: '320px', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[latitude, longitude]} icon={BUS_ICON}>
          {label && <Popup>{label}</Popup>}
        </Marker>
        <Recenter latitude={latitude} longitude={longitude} />
      </MapContainer>
    </div>
  );
}
