import { AppState } from '../types';

/**
 * Export data to GeoJSON format
 */
export function exportToGeoJSON(state: AppState): any {
  const features: any[] = [];

  // Add Central Óptica points
  state.centrais.forEach(central => {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [central.longitude, central.latitude],
      },
      properties: {
        type: 'central_optica',
        id: central.id,
        name: central.name,
        city: central.city,
        ...central,
      },
    });
  });

  // Add Caixa de Emenda points
  state.caixasEmenda.forEach(ceo => {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [ceo.longitude, ceo.latitude],
      },
      properties: {
        type: 'caixa_emenda',
        id: ceo.id,
        name: ceo.name,
        ...ceo,
      },
    });
  });

  // Add Caixa Terminação de Derivação points
  state.caixasDerivacao.forEach(deriv => {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [deriv.longitude, deriv.latitude],
      },
      properties: {
        type: 'caixa_terminacao_derivacao',
        id: deriv.id,
        name: deriv.name,
        ...deriv,
      },
    });
  });

  // Add Caixa Terminação Óptica points
  state.caixasOpticas.forEach(cto => {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [cto.longitude, cto.latitude],
      },
      properties: {
        type: 'caixa_terminacao_optica',
        id: cto.id,
        name: cto.name,
        ...cto,
      },
    });
  });

  // Add PTO points
  state.ptos.forEach(pto => {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [pto.longitude, pto.latitude],
      },
      properties: {
        type: 'pto',
        id: pto.id,
        name: pto.name,
        ...pto,
      },
    });
  });

  // Add cables as LineStrings
  state.cables.forEach(cable => {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: cable.geometry.map(([lat, lon]) => [lon, lat]),
      },
      properties: {
        type: 'cable',
        id: cable.id,
        ...cable,
      },
    });
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Export data to CSV format
 */
export function exportToCSV(state: AppState): { [key: string]: string } {
  const csvFiles: { [key: string]: string } = {};

  // Central Óptica CSV
  let centraisCSV = 'ID,Nome,Cidade,Latitude,Longitude,Placas,Capacidade\n';
  state.centrais.forEach(c => {
    centraisCSV += `${c.id},"${c.name}","${c.city}",${c.latitude},${c.longitude},"${c.plates.join(';')}",${c.capacity}\n`;
  });
  csvFiles['centrais_opticas.csv'] = centraisCSV;

  // Caixa de Emenda CSV
  let ceosCSV = 'ID,Nome,Latitude,Longitude,POP_Origem,Reserva_Tecnica_m\n';
  state.caixasEmenda.forEach(c => {
    ceosCSV += `${c.id},"${c.name}",${c.latitude},${c.longitude},${c.popOrigin},${c.technicalReserveMeters || 0}\n`;
  });
  csvFiles['caixas_emenda.csv'] = ceosCSV;

  // Fusões CSV
  let fusoesCSV = 'Caixa_ID,Caixa_Tipo,Cor_Entrada,Cor_Saida,Observacao\n';
  state.caixasEmenda.forEach(ceo => {
    ceo.fusions.forEach(f => {
      fusoesCSV += `${ceo.id},caixa_emenda,${f.inputColor},${f.outputColor},"${f.observation || ''}"\n`;
    });
  });
  state.caixasDerivacao.forEach(deriv => {
    deriv.fusions.forEach(f => {
      fusoesCSV += `${deriv.id},caixa_derivacao,${f.inputColor},${f.outputColor},"${f.observation || ''}"\n`;
    });
  });
  csvFiles['fusoes.csv'] = fusoesCSV;

  // Cables CSV
  let cablesCSV = 'ID,Origem_Tipo,Origem_ID,Destino_Tipo,Destino_ID,POP,Placa,PON,Fusao\n';
  state.cables.forEach(c => {
    cablesCSV += `${c.id},${c.originType},${c.originId},${c.destinationType},${c.destinationId},${c.fusionProperties?.pop || ''},${c.fusionProperties?.plate || ''},${c.fusionProperties?.pon || ''},"${c.fusionProperties?.fusionString || ''}"\n`;
  });
  csvFiles['cabos.csv'] = cablesCSV;

  return csvFiles;
}

/**
 * Import data from GeoJSON
 */
export function importFromGeoJSON(geojson: any): Partial<AppState> {
  const state: Partial<AppState> = {
    centrais: [],
    caixasEmenda: [],
    caixasDerivacao: [],
    caixasOpticas: [],
    ptos: [],
    cables: [],
  };

  if (!geojson.features) return state;

  geojson.features.forEach((feature: any) => {
    const props = feature.properties;
    const geom = feature.geometry;

    switch (props.type) {
      case 'central_optica':
        state.centrais!.push({
          id: props.id,
          name: props.name,
          city: props.city,
          latitude: geom.coordinates[1],
          longitude: geom.coordinates[0],
          description: props.description,
          plates: props.plates || [],
          ponsPerPlate: props.ponsPerPlate || {},
          outputTubes: props.outputTubes || 0,
          outputFibers: props.outputFibers || 0,
          capacity: props.capacity || 0,
          availablePorts: props.availablePorts || 0,
        });
        break;

      case 'caixa_emenda':
        state.caixasEmenda!.push({
          id: props.id,
          name: props.name,
          latitude: geom.coordinates[1],
          longitude: geom.coordinates[0],
          popOrigin: props.popOrigin,
          plateOrigin: props.plateOrigin,
          inputs: props.inputs || [],
          outputs: props.outputs || [],
          fusions: props.fusions || [],
          technicalReserveMeters: props.technicalReserveMeters,
          leftoverColors: props.leftoverColors || [],
          observations: props.observations,
        });
        break;

      case 'caixa_terminacao_derivacao':
        state.caixasDerivacao!.push({
          id: props.id,
          name: props.name,
          latitude: geom.coordinates[1],
          longitude: geom.coordinates[0],
          popOrigin: props.popOrigin,
          ceoOrigin: props.ceoOrigin,
          plate: props.plate,
          pon: props.pon,
          fusions: props.fusions || [],
          splitters: props.splitters || [],
          technicalReserveMeters: props.technicalReserveMeters,
          leftoverColors: props.leftoverColors || [],
          observations: props.observations,
        });
        break;

      case 'caixa_terminacao_optica':
        state.caixasOpticas!.push({
          id: props.id,
          name: props.name,
          latitude: geom.coordinates[1],
          longitude: geom.coordinates[0],
          derivationOrigin: props.derivationOrigin,
          popOrigin: props.popOrigin,
          plate: props.plate,
          pon: props.pon,
          finalFiberColor: props.finalFiberColor,
          splitter: props.splitter,
          availablePorts: props.availablePorts || 0,
          technicalReserveMeters: props.technicalReserveMeters,
          observations: props.observations,
        });
        break;

      case 'pto':
        state.ptos!.push({
          id: props.id,
          name: props.name,
          latitude: geom.coordinates[1],
          longitude: geom.coordinates[0],
          internalStructure: props.internalStructure || false,
          internalSplitters: props.internalSplitters,
          technicalReserveMeters: props.technicalReserveMeters,
          observations: props.observations,
        });
        break;

      case 'cable':
        if (geom.type === 'LineString') {
          state.cables!.push({
            id: props.id,
            originType: props.originType,
            originId: props.originId,
            destinationType: props.destinationType,
            destinationId: props.destinationId,
            geometry: geom.coordinates.map(([lon, lat]: [number, number]) => [lat, lon]),
            defaultColor: props.defaultColor || '#000000',
            fusionProperties: props.fusionProperties,
            metadata: props.metadata,
          });
        }
        break;
    }
  });

  return state;
}

/**
 * Download file to user's computer
 */
export function downloadFile(content: string, filename: string, mimeType: string = 'text/plain') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generate report text
 */
export function generateReport(state: AppState): string {
  let report = '='.repeat(80) + '\n';
  report += 'RELATÓRIO DO SISTEMA DE MAPEAMENTO DE REDE DE FIBRA ÓPTICA\n';
  report += '='.repeat(80) + '\n\n';
  report += `Data: ${new Date().toLocaleString('pt-BR')}\n\n`;

  report += '1. RESUMO GERAL\n';
  report += '-'.repeat(80) + '\n';
  report += `Centrais Ópticas: ${state.centrais.length}\n`;
  report += `Caixas de Emenda: ${state.caixasEmenda.length}\n`;
  report += `Caixas de Derivação: ${state.caixasDerivacao.length}\n`;
  report += `Caixas Ópticas: ${state.caixasOpticas.length}\n`;
  report += `PTOs: ${state.ptos.length}\n`;
  report += `Cabos: ${state.cables.length}\n`;
  report += `Registros OTDR: ${state.otdrLogs.length}\n\n`;

  report += '2. CENTRAIS ÓPTICAS\n';
  report += '-'.repeat(80) + '\n';
  state.centrais.forEach(c => {
    report += `\n${c.name} (${c.city})\n`;
    report += `  Localização: ${c.latitude}, ${c.longitude}\n`;
    report += `  Placas: ${c.plates.join(', ')}\n`;
    report += `  Capacidade: ${c.capacity} portas\n`;
  });

  report += '\n\n3. RESERVAS TÉCNICAS\n';
  report += '-'.repeat(80) + '\n';
  let totalReserve = 0;
  state.caixasEmenda.forEach(c => {
    if (c.technicalReserveMeters) {
      report += `${c.name}: ${c.technicalReserveMeters}m\n`;
      totalReserve += c.technicalReserveMeters;
    }
  });
  state.caixasDerivacao.forEach(c => {
    if (c.technicalReserveMeters) {
      report += `${c.name}: ${c.technicalReserveMeters}m\n`;
      totalReserve += c.technicalReserveMeters;
    }
  });
  report += `\nTotal de Reserva Técnica: ${totalReserve}m\n`;

  report += '\n\n4. REGISTROS OTDR\n';
  report += '-'.repeat(80) + '\n';
  state.otdrLogs.forEach(log => {
    report += `\n${log.timestamp}\n`;
    report += `  POP: ${log.popId}, Placa: ${log.plate}, PON: ${log.pon}\n`;
    report += `  Distância Medida: ${log.measuredDistanceMeters}m\n`;
    report += `  Margem de Erro: ±${log.marginErrorMeters}m\n`;
    if (log.estimatedPoint) {
      report += `  Ponto Estimado: ${log.estimatedPoint.latitude}, ${log.estimatedPoint.longitude}\n`;
    }
  });

  report += '\n\n' + '='.repeat(80) + '\n';
  report += 'FIM DO RELATÓRIO\n';
  report += '='.repeat(80) + '\n';

  return report;
}
