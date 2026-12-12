import { useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import { Alert, Button, Input, Modal } from '@/components/ui';
import { osmEmbedUrl } from './media';

const EMPTY = { latitude: '', longitude: '', name: '', address: '', link: '' };

/** Pulls coordinates out of a pasted Google / Apple / OSM maps link or a plain "lat, lng". */
function parseCoordinates(text) {
  const t = decodeURIComponent(String(text || ''));
  const patterns = [
    /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/, // google .../@28.61,77.20,15z
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/, // google place data
    /[?&](?:q|query|ll|sll|daddr|center)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/, // ?q=lat,lng
    /[?&]mlat=(-?\d{1,2}\.\d+)&mlon=(-?\d{1,3}\.\d+)/, // openstreetmap
    /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/, // "28.61, 77.20"
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) return { latitude: m[1], longitude: m[2] };
  }
  return null;
}

const valid = (lat, lng) => {
  const a = Number(lat);
  const b = Number(lng);
  return lat !== '' && lng !== '' && Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180;
};

/** Share a location pin: current position, a pasted maps link, or typed coordinates. */
export function LocationModal({ open, onClose, onSend }) {
  const [form, setForm] = useState(EMPTY);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState(null);
  const [sending, setSending] = useState(false);

  const close = () => {
    setForm(EMPTY);
    setGeoError(null);
    onClose();
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const ok = valid(form.latitude, form.longitude);
  const point = ok ? { latitude: Number(form.latitude), longitude: Number(form.longitude) } : null;

  const useCurrent = () => {
    if (!navigator.geolocation) {
      setGeoError('This browser cannot share its location.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setLocating(false);
      },
      (err) => {
        setGeoError(err.code === 1 ? 'Location permission was denied. Allow it in the browser, or paste a maps link.' : 'Couldn’t get your location. Paste a maps link instead.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const onLink = (e) => {
    const link = e.target.value;
    const coords = parseCoordinates(link);
    setForm((f) => ({ ...f, link, ...(coords ?? {}) }));
  };

  const send = async (e) => {
    e.preventDefault();
    if (!ok) return;
    setSending(true);
    try {
      await onSend({ ...point, name: form.name.trim(), address: form.address.trim() });
      close();
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal open={open} onClose={close} size="lg" dismissible={!sending}>
      <form onSubmit={send} noValidate className="flex min-h-0 flex-col">
        <Modal.Header title="Send location" description="The customer gets a map pin they can open in their maps app." />
        <Modal.Body className="flex flex-col gap-4">
          <div className="relative h-52 overflow-hidden rounded-card border border-line bg-sunken">
            {point ? (
              <iframe title="Map preview" src={osmEmbedUrl(point)} className="size-full border-0" loading="lazy" />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 text-ink-3">
                <MapPin aria-hidden="true" className="size-8 text-[#1fa855]" strokeWidth={1.5} />
                <p className="text-[13px]">Pick a location to see it on the map</p>
              </div>
            )}
          </div>

          <Button type="button" variant="secondary" icon={LocateFixed} loading={locating} onClick={useCurrent} className="self-start">
            Use my current location
          </Button>
          {geoError && <Alert variant="warning">{geoError}</Alert>}

          <Input
            label="Or paste a Google Maps link"
            placeholder="https://maps.google.com/…  or  28.6139, 77.2090"
            value={form.link}
            onChange={onLink}
            hint={form.link && !parseCoordinates(form.link) ? 'No coordinates found in this link. Short links (maps.app.goo.gl) must be opened first and the full URL copied.' : undefined}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Latitude" inputMode="decimal" placeholder="28.6139" value={form.latitude} onChange={set('latitude')} required />
            <Input label="Longitude" inputMode="decimal" placeholder="77.2090" value={form.longitude} onChange={set('longitude')} required />
          </div>
          <Input label="Place name (optional)" placeholder="Repairo Moto Service Centre" value={form.name} onChange={set('name')} maxLength={200} />
          <Input label="Address (optional)" placeholder="Plot 12, Sector 5, Noida" value={form.address} onChange={set('address')} maxLength={500} />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={close} disabled={sending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" icon={MapPin} loading={sending} disabled={!ok}>
            Send location
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  );
}
