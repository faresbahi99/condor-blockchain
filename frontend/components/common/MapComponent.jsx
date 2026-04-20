import { useEffect, useRef } from 'react';

export default function MapComponent({ coordinates = { lat: 36.0733, lng: 4.7639, zoom: 13 } }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const initAttemptedRef = useRef(false);

  useEffect(() => {
    // منع أي محاولة تهيئة إضافية
    if (initAttemptedRef.current) return;
    initAttemptedRef.current = true;

    let isMounted = true;

    const initMap = async () => {
      if (!mapRef.current || !isMounted) return;

      // تنظيف أي خريطة موجودة مسبقاً في الحاوية
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      // إفراغ الحاوية من أي محتوى متبقي
      while (mapRef.current.firstChild) {
        mapRef.current.removeChild(mapRef.current.firstChild);
      }

      // إزالة الخاصية التي يضعها Leaflet إذا كانت موجودة
      if (mapRef.current._leaflet_id) {
        delete mapRef.current._leaflet_id;
      }

      // استيراد Leaflet ديناميكياً
      const L = await import('leaflet');
      await import('leaflet/dist/leaflet.css');

      // إصلاح أيقونات العلامة
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      });

      if (!mapRef.current || !isMounted) return;

      // إنشاء الخريطة
      const map = L.map(mapRef.current).setView([coordinates.lat, coordinates.lng], coordinates.zoom);
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> & CartoDB',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);

      L.marker([coordinates.lat, coordinates.lng])
        .addTo(map)
        .bindPopup('<b>Condor HQ</b><br/>Zone Industrielle, Bordj Bou Arréridj')
        .openPopup();

      mapInstanceRef.current = map;
    };

    initMap();

    // تنظيف كامل عند إزالة المكون
    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      if (mapRef.current) {
        while (mapRef.current.firstChild) {
          mapRef.current.removeChild(mapRef.current.firstChild);
        }
        delete mapRef.current._leaflet_id;
      }
      initAttemptedRef.current = false;
    };
  }, [coordinates]);

  return <div ref={mapRef} className="w-full h-full min-h-[300px] rounded-lg" />;
}