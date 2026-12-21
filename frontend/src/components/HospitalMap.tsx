import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet'
import { useEffect } from 'react'
import { useI18n } from '../lib/i18n'

function Fit({ pts }: { pts: [number, number][] }) {
  const map = useMap()
  useEffect(() => { if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 12, animate: false }) }, [JSON.stringify(pts)])
  return null
}
export const CAT_COLOR: Record<string, string> = { government: '#0f4c4a', private_nabh: '#e8890c', private_non_nabh: '#5a9e98', private_unstated: '#b5651d' }
export default function HospitalMap({ hospitals, home, selected = [] }: { hospitals: any[]; home?: any; selected?: string[] }) {
  const { t } = useI18n()
  const pts: [number, number][] = hospitals.map(h => [h.lat, h.lon])
  if (home) pts.push([home.lat, home.lon])
  return <div className="rounded-2xl overflow-hidden border border-black/10 h-72 relative z-0">
    <MapContainer center={[23.2, 77.2]} zoom={8} zoomAnimation={false} fadeAnimation={false} markerZoomAnimation={false} className="h-full w-full" scrollWheelZoom={false}>
      <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Fit pts={pts} />
      {home && <CircleMarker center={[home.lat, home.lon]} radius={9} pathOptions={{ color: '#1d2a2a', fillColor: '#fff', fillOpacity: 1, weight: 3 }}><Popup>{t('homeCity')}</Popup></CircleMarker>}
      {hospitals.map(h => <CircleMarker key={h.id} center={[h.lat, h.lon]} radius={selected.includes(h.id) ? 11 : 7}
        pathOptions={{ color: selected.includes(h.id) ? '#1d2a2a' : '#fff', weight: 2, fillColor: CAT_COLOR[h.category] || '#8a8a8a', fillOpacity: 0.95 }}>
        <Popup><b>{h.name}</b><br />{t(h.category as any) || h.category}<br />{h.emergency_24x7 === 'yes' ? '24x7 emergency' : ''}</Popup>
      </CircleMarker>)}
    </MapContainer>
  </div>
}
