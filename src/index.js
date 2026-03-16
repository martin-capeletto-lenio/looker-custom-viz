import { createRoot } from 'react-dom/client';
import * as dscc from '@google/dscc';
import Viz from './components/Viz';
import './styles.css';

let root = null;

/**
 * Looker Studio Community Visualization
 * Docs: https://developers.google.com/looker-studio/visualization/reference
 *
 * dscc calls this on first load and on every data / style / theme change.
 * message shape (objectTransform):
 *   message.tables.DEFAULT  — array of row objects keyed by config field IDs
 *   message.fields          — field metadata keyed by config field IDs
 *   message.style           — { [styleElementId]: { value, defaultValue } }
 */
// In production, Looker Studio provides an empty iframe body.
// In the dev preview, we render into #dscc so the toolbar can coexist.
const mountEl = document.getElementById('dscc') ?? document.body;

function drawViz(message) {
  if (!root) {
    mountEl.style.position = 'relative';
    root = createRoot(mountEl);
  }

  const rows = (message.tables?.DEFAULT ?? []).map((row) => ({
    label: row.dimension?.[0] ?? '',
    value: Number(row.measure?.[0] ?? 0),
  }));

  if (!rows.length) {
    root.render(<div className="viz-loading">No data</div>);
    return;
  }

  const config = {
    chart_type:  message.style?.chartType?.value  ?? 'bar',
    show_labels: message.style?.showLabels?.value ?? false,
    // Looker Studio passes individual color style values; map them to an array
    color_range: [
      message.style?.color1?.value?.color ?? '#4e79a7',
      message.style?.color2?.value?.color ?? '#f28e2b',
      message.style?.color3?.value?.color ?? '#e15759',
      message.style?.color4?.value?.color ?? '#76b7b2',
      message.style?.color5?.value?.color ?? '#59a14f',
    ],
  };

  root.render(
    <Viz
      rows={rows}
      config={config}
      width={dscc.getWidth()}
      height={dscc.getHeight()}
    />
  );
}

dscc.subscribeToData(drawViz, { transform: dscc.objectTransform });
