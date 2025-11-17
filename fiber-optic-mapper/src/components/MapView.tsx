import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AppState, Cable } from '../types';
import { getCableColor } from '../utils/routing';

// Fix Leaflet default icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface MapViewProps {
  state: AppState;
  onElementClick: (type: string, id: string) => void;
  onMapClick: (lat: number, lng: number) => void;
  drawingMode?: 'point' | 'line' | null;
  drawingType?: 'central' | 'ceo' | 'cto_deriv' | 'cto_comum' | 'pto' | null;
}

export default function MapView({
  state,
  onElementClick,
  onMapClick,
  drawingMode,
  drawingType,
}: MapViewProps) {
  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});
  const polylinesRef = useRef<{ [key: string]: L.Polyline }>({});
  const [isDrawingLine, setIsDrawingLine] = useState(false);
  const [linePoints, setLinePoints] = useState<[number, number][]>([]);
  const tempLineRef = useRef<L.Polyline | null>(null);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current).setView([-21.1236, -42.2858], 13);

    // Add OpenStreetMap tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Add Esri satellite layer (optional, can be toggled)
    const esriSatellite = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles © Esri',
        maxZoom: 19,
      }
    );

    // Layer control
    const baseMaps = {
      'OpenStreetMap': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'),
      'Satellite': esriSatellite,
    };

    L.control.layers(baseMaps).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Handle map clicks for drawing
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (drawingMode === 'point') {
        onMapClick(e.latlng.lat, e.latlng.lng);
      } else if (drawingMode === 'line') {
        const newPoints = [...linePoints, [e.latlng.lat, e.latlng.lng] as [number, number]];
        setLinePoints(newPoints);

        if (tempLineRef.current) {
          map.removeLayer(tempLineRef.current);
        }

        const tempLine = L.polyline(newPoints, {
          color: '#3b82f6',
          weight: 3,
          opacity: 0.7,
          dashArray: '5, 10',
        }).addTo(map);

        tempLineRef.current = tempLine;
      }
    };

    map.on('click', handleClick);

    return () => {
      map.off('click', handleClick);
    };
  }, [drawingMode, linePoints, onMapClick]);

  // Custom icons for different element types
  const getIcon = (type: string) => {
    const iconColors: { [key: string]: string } = {
      central: '#3b82f6', // blue
      ceo: '#eab308', // yellow
      cto_deriv: '#f97316', // orange
      cto_comum: '#10b981', // green
      pto: '#06b6d4', // cyan
    };

    const color = iconColors[type] || '#6b7280';

    return L.divIcon({
      className: 'custom-marker',
      html: `
        <div style="
          background-color: ${color};
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 3px solid white;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        "></div>
      `,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
  };

  // Render markers
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Clear existing markers
    Object.values(markersRef.current).forEach(marker => map.removeLayer(marker));
    markersRef.current = {};

    // Add Central Óptica markers
    state.centrais.forEach(central => {
      const marker = L.marker([central.latitude, central.longitude], {
        icon: getIcon('central'),
      })
        .bindPopup(`
          <div class="p-2">
            <h3 class="font-bold text-blue-600">Central Óptica</h3>
            <p class="text-sm">${central.name}</p>
            <p class="text-xs text-gray-600">${central.city}</p>
          </div>
        `)
        .on('click', () => onElementClick('central', central.id))
        .addTo(map);

      markersRef.current[`central-${central.id}`] = marker;
    });

    // Add Caixa de Emenda markers
    state.caixasEmenda.forEach(ceo => {
      const marker = L.marker([ceo.latitude, ceo.longitude], {
        icon: getIcon('ceo'),
      })
        .bindPopup(`
          <div class="p-2">
            <h3 class="font-bold text-yellow-600">Caixa de Emenda</h3>
            <p class="text-sm">${ceo.name}</p>
            ${ceo.technicalReserveMeters ? `<p class="text-xs">Reserva: ${ceo.technicalReserveMeters}m</p>` : ''}
          </div>
        `)
        .on('click', () => onElementClick('ceo', ceo.id))
        .addTo(map);

      markersRef.current[`ceo-${ceo.id}`] = marker;
    });

    // Add Caixa Terminação de Derivação markers
    state.caixasDerivacao.forEach(deriv => {
      const marker = L.marker([deriv.latitude, deriv.longitude], {
        icon: getIcon('cto_deriv'),
      })
        .bindPopup(`
          <div class="p-2">
            <h3 class="font-bold text-orange-600">Caixa de Derivação</h3>
            <p class="text-sm">${deriv.name}</p>
            ${deriv.plate ? `<p class="text-xs">Placa: ${deriv.plate}</p>` : ''}
            ${deriv.pon ? `<p class="text-xs">PON: ${deriv.pon}</p>` : ''}
          </div>
        `)
        .on('click', () => onElementClick('cto_deriv', deriv.id))
        .addTo(map);

      markersRef.current[`cto_deriv-${deriv.id}`] = marker;
    });

    // Add Caixa Terminação Óptica markers
    state.caixasOpticas.forEach(cto => {
      const marker = L.marker([cto.latitude, cto.longitude], {
        icon: getIcon('cto_comum'),
      })
        .bindPopup(`
          <div class="p-2">
            <h3 class="font-bold text-green-600">Caixa Óptica</h3>
            <p class="text-sm">${cto.name}</p>
            ${cto.pon ? `<p class="text-xs">PON: ${cto.pon}</p>` : ''}
          </div>
        `)
        .on('click', () => onElementClick('cto_comum', cto.id))
        .addTo(map);

      markersRef.current[`cto_comum-${cto.id}`] = marker;
    });

    // Add PTO markers
    state.ptos.forEach(pto => {
      const marker = L.marker([pto.latitude, pto.longitude], {
        icon: getIcon('pto'),
      })
        .bindPopup(`
          <div class="p-2">
            <h3 class="font-bold text-cyan-600">PTO</h3>
            <p class="text-sm">${pto.name}</p>
          </div>
        `)
        .on('click', () => onElementClick('pto', pto.id))
        .addTo(map);

      markersRef.current[`pto-${pto.id}`] = marker;
    });
  }, [state.centrais, state.caixasEmenda, state.caixasDerivacao, state.caixasOpticas, state.ptos, onElementClick]);

  // Render cables
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Clear existing polylines
    Object.values(polylinesRef.current).forEach(polyline => map.removeLayer(polyline));
    polylinesRef.current = {};

    // Add cables
    state.cables.forEach(cable => {
      const color = getCableColor(state, cable, state.viewMode, state.filters);

      const polyline = L.polyline(cable.geometry, {
        color: color,
        weight: 3,
        opacity: 0.8,
      })
        .bindPopup(`
          <div class="p-2">
            <h3 class="font-bold">Cabo</h3>
            <p class="text-xs">De: ${cable.originType} → ${cable.destinationType}</p>
            ${cable.fusionProperties?.fusionString ? `<p class="text-xs">Fusão: ${cable.fusionProperties.fusionString}</p>` : ''}
          </div>
        `)
        .on('click', () => onElementClick('cable', cable.id))
        .addTo(map);

      polylinesRef.current[`cable-${cable.id}`] = polyline;
    });
  }, [state.cables, state.viewMode, state.filters, onElementClick]);

  // Add OTDR break point marker
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;

    // Remove existing break markers
    map.eachLayer(layer => {
      if ((layer as any).options?.className === 'otdr-break-marker') {
        map.removeLayer(layer);
      }
    });

    // Add new break markers
    state.otdrLogs.forEach(log => {
      if (log.estimatedPoint) {
        const breakIcon = L.divIcon({
          className: 'otdr-break-marker',
          html: `
            <div class="pulse-red" style="
              background-color: #ef4444;
              width: 20px;
              height: 20px;
              border-radius: 50%;
              border: 3px solid white;
              box-shadow: 0 0 10px rgba(239, 68, 68, 0.8);
            "></div>
          `,
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });

        L.marker([log.estimatedPoint.latitude, log.estimatedPoint.longitude], {
          icon: breakIcon,
        })
          .bindPopup(`
            <div class="p-2">
              <h3 class="font-bold text-red-600">Rompimento Detectado</h3>
              <p class="text-xs">Distância: ${log.measuredDistanceMeters}m</p>
              <p class="text-xs">Margem: ±${log.marginErrorMeters}m</p>
              <p class="text-xs">${log.timestamp}</p>
            </div>
          `)
          .addTo(map);
      }
    });
  }, [state.otdrLogs]);

  return (
    <div ref={mapContainerRef} className="w-full h-full rounded-lg overflow-hidden shadow-2xl" />
  );
}
