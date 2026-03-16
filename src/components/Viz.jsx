import { useRef, useEffect } from 'react';
import * as d3 from 'd3';

export default function Viz({ rows, config, width, height }) {
  const svgRef     = useRef(null);
  const tooltipRef = useRef(null);

  useEffect(() => {
    if (!rows?.length || !svgRef.current) return;
    draw(svgRef.current, tooltipRef.current, rows, config, width, height);
  }, [rows, config, width, height]);

  return (
    <>
      <svg ref={svgRef} width={width} height={height} />
      <div ref={tooltipRef} className="viz-tooltip" />
    </>
  );
}

// ─── Drawing logic ────────────────────────────────────────────────────────────

function draw(svgEl, tooltipEl, rows, config, totalWidth, totalHeight) {
  const margin  = { top: 20, right: 20, bottom: 60, left: 60 };
  const w = totalWidth  - margin.left - margin.right;
  const h = totalHeight - margin.top  - margin.bottom;

  const chartType  = config.chart_type  ?? 'bar';
  const colors     = config.color_range ?? ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f'];
  const showLabels = config.show_labels ?? false;
  const horizontal = chartType === 'bar_horizontal';

  const svg = d3.select(svgEl);
  svg.selectAll('*').remove();

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  // ── Tooltip helpers ─────────────────────────────────────────────────────────
  const tooltip = d3.select(tooltipEl);

  function showTooltip(event, d) {
    tooltip
      .style('opacity', 1)
      .html(`<strong>${d.label}</strong><br/>${d3.format(',.2f')(d.value)}`);
    moveTooltip(event);
  }

  function moveTooltip(event) {
    const [mx, my] = d3.pointer(event, svgEl.parentElement);
    tooltip
      .style('left', `${mx + 14}px`)
      .style('top',  `${my - 28}px`);
  }

  function hideTooltip() {
    tooltip.style('opacity', 0);
  }

  // ── Scales ─────────────────────────────────────────────────────────────────
  const labels = rows.map((r) => r.label);
  const values = rows.map((r) => r.value);
  const maxVal = d3.max(values);

  let xScale, yScale;

  if (horizontal) {
    xScale = d3.scaleLinear().domain([0, maxVal]).nice().range([0, w]);
    yScale = d3.scaleBand().domain(labels).range([0, h]).padding(0.2);
  } else {
    xScale = d3.scaleBand().domain(labels).range([0, w]).padding(0.2);
    yScale = d3.scaleLinear().domain([0, maxVal]).nice().range([h, 0]);
  }

  const colorScale = d3.scaleOrdinal().domain(labels).range(colors);

  // ── Axes ───────────────────────────────────────────────────────────────────
  g.append('g')
    .attr('class', 'axis axis--x')
    .attr('transform', `translate(0,${h})`)
    .call(horizontal ? d3.axisBottom(xScale).ticks(5) : d3.axisBottom(xScale))
    .selectAll('text')
    .attr('dy', '1em')
    .attr('transform', horizontal ? '' : 'rotate(-30)')
    .style('text-anchor', horizontal ? 'middle' : 'end');

  g.append('g')
    .attr('class', 'axis axis--y')
    .call(horizontal ? d3.axisLeft(yScale) : d3.axisLeft(yScale).ticks(5));

  // ── Bars ───────────────────────────────────────────────────────────────────
  if (chartType === 'bar' || horizontal) {
    g.selectAll('.bar')
      .data(rows)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('fill', (d) => colorScale(d.label))
      .attr('rx', 3)
      .attr(horizontal ? 'y'      : 'x',      (d) => (horizontal ? yScale(d.label) : xScale(d.label)))
      .attr(horizontal ? 'x'      : 'y',      (d) => (horizontal ? 0 : yScale(d.value)))
      .attr(horizontal ? 'width'  : 'height', (d) => (horizontal ? xScale(d.value) : h - yScale(d.value)))
      .attr(horizontal ? 'height' : 'width',  horizontal ? yScale.bandwidth() : xScale.bandwidth())
      .on('mouseover', showTooltip)
      .on('mousemove', moveTooltip)
      .on('mouseleave', hideTooltip);

    if (showLabels) {
      g.selectAll('.label')
        .data(rows)
        .enter()
        .append('text')
        .attr('class', 'label')
        .attr('fill', '#444')
        .attr('font-size', 11)
        .attr('text-anchor', horizontal ? 'start' : 'middle')
        .attr('x', (d) => horizontal ? xScale(d.value) + 4 : xScale(d.label) + xScale.bandwidth() / 2)
        .attr('y', (d) => horizontal ? yScale(d.label) + yScale.bandwidth() / 2 + 4 : yScale(d.value) - 4)
        .text((d) => d3.format(',.1f')(d.value));
    }
  }

  // ── Line / Area ────────────────────────────────────────────────────────────
  if (chartType === 'line' || chartType === 'area') {
    const midX = (d) => xScale(d.label) + xScale.bandwidth() / 2;

    const line = d3.line()
      .x(midX)
      .y((d) => yScale(d.value))
      .curve(d3.curveMonotoneX);

    if (chartType === 'area') {
      const area = d3.area()
        .x(midX)
        .y0(h)
        .y1((d) => yScale(d.value))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(rows)
        .attr('class', 'area')
        .attr('fill', colors[0])
        .attr('fill-opacity', 0.15)
        .attr('d', area);
    }

    g.append('path')
      .datum(rows)
      .attr('class', 'line')
      .attr('fill', 'none')
      .attr('stroke', colors[0])
      .attr('stroke-width', 2.5)
      .attr('d', line);

    // Invisible wide hit-target line for smoother mouseover
    g.append('path')
      .datum(rows)
      .attr('fill', 'none')
      .attr('stroke', 'transparent')
      .attr('stroke-width', 20)
      .attr('d', line)
      .on('mousemove', (event) => {
        const [mx] = d3.pointer(event, g.node());
        // Find closest point
        const bisect = d3.bisector((d) => midX(d)).center;
        const idx = bisect(rows, mx);
        if (rows[idx]) {
          showTooltip(event, rows[idx]);
          // Highlight the dot
          g.selectAll('.dot').attr('r', (_, i) => i === idx ? 6 : 4);
        }
      })
      .on('mouseleave', () => {
        hideTooltip();
        g.selectAll('.dot').attr('r', 4);
      });

    g.selectAll('.dot')
      .data(rows)
      .enter()
      .append('circle')
      .attr('class', 'dot')
      .attr('cx', midX)
      .attr('cy', (d) => yScale(d.value))
      .attr('r', 4)
      .attr('fill', (d) => colorScale(d.label))
      .attr('stroke', '#fff')
      .attr('stroke-width', 1.5)
      .on('mouseover', showTooltip)
      .on('mousemove', moveTooltip)
      .on('mouseleave', () => {
        hideTooltip();
        g.selectAll('.dot').attr('r', 4);
      });
  }
}
