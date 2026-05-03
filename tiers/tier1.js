export function analyzeTier1(instrDict) {
  const extensions = {};
  const sharedInstructions = [];

  for (const instrName in instrDict) {
    const instr = instrDict[instrName];
    const tags = instr.extension || [];

    if (tags.length > 1) {
      sharedInstructions.push({
        name: instrName,
        extensions: tags,
      });
    }

    for (const tag of tags) {
      if (!extensions[tag]) {
        extensions[tag] = [];
      }

      extensions[tag].push(instrName);
    }
  }

  const sortedTags = Object.keys(extensions).sort();

  for (const tag of sortedTags) {
    extensions[tag].sort();
  }

  sharedInstructions.sort((a, b) => a.name.localeCompare(b.name));

  return {
    totalInstructions: Object.keys(instrDict).length,
    totalExtensionTags: sortedTags.length,
    sortedTags,
    extensions,
    sharedInstructions,
  };
}

export function buildSharedExtensionGraph(extensions) {
  const edges = {};

  for (const tag of Object.keys(extensions)) {
    const instructions = extensions[tag];

    for (const instr of instructions) {
      if (!edges[instr]) {
        edges[instr] = [];
      }

      edges[instr].push(tag);
    }
  }

  const pairMap = new Map();

  for (const instr of Object.keys(edges)) {
    const tags = edges[instr].sort();

    for (let i = 0; i < tags.length; i += 1) {
      for (let j = i + 1; j < tags.length; j += 1) {
        const left = tags[i];
        const right = tags[j];
        const key = `${left}::${right}`;

        if (!pairMap.has(key)) {
          pairMap.set(key, []);
        }

        pairMap.get(key).push(instr);
      }
    }
  }

  return [...pairMap.entries()]
    .map(([key, instructions]) => {
      const [from, to] = key.split('::');
      instructions.sort();

      return {
        from,
        to,
        instructions,
      };
    })
    .sort((a, b) => {
      const left = `${a.from}:${a.to}`;
      const right = `${b.from}:${b.to}`;
      return left.localeCompare(right);
    });
}

function getGraphNodes(edges) {
  return [...new Set(edges.flatMap((edge) => [edge.from, edge.to]))].sort();
}

function getGraphLayout(edges) {
  const nodes = getGraphNodes(edges);
  const width = 1800;
  const height = 1800;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 650;
  const positions = {};

  nodes.forEach((node, index) => {
    const angle = (Math.PI * 2 * index) / nodes.length - Math.PI / 2;
    positions[node] = {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    };
  });

  return { nodes, positions, width, height };
}

export function buildGraphHtml(edges) {
  const { nodes, positions, width, height } = getGraphLayout(edges);
  const payload = JSON.stringify({
    width,
    height,
    nodes: nodes.map((id) => ({
      id,
      x: positions[id].x,
      y: positions[id].y,
    })),
    edges: edges.map((edge) => ({
      from: edge.from,
      to: edge.to,
      count: edge.instructions.length,
      instructions: edge.instructions,
    })),
  });

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Shared Extension Graph</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #f8fafc;
      --panel: #ffffff;
      --line: #cbd5e1;
      --text: #0f172a;
      --muted: #475569;
      --blue: #2563eb;
      --blue-dark: #1d4ed8;
      --edge: #94a3b8;
      --edge-hot: #f97316;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
    }
    .app {
      display: grid;
      grid-template-columns: 300px 1fr;
      min-height: 100vh;
    }
    .sidebar {
      border-right: 1px solid var(--line);
      background: var(--panel);
      padding: 20px;
      overflow: auto;
    }
    .sidebar h1 {
      margin: 0 0 10px;
      font-size: 22px;
    }
    .sidebar p {
      margin: 0 0 16px;
      color: var(--muted);
      line-height: 1.4;
    }
    .sidebar input {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--line);
      border-radius: 8px;
      font-size: 14px;
    }
    .stats, .details {
      margin-top: 18px;
      padding: 14px;
      border: 1px solid var(--line);
      border-radius: 10px;
      background: #f8fafc;
    }
    .stats div, .details div {
      margin-bottom: 8px;
      font-size: 14px;
    }
    .details strong {
      display: block;
      margin-bottom: 8px;
      font-size: 15px;
    }
    .canvas-wrap {
      position: relative;
      overflow: hidden;
    }
    .toolbar {
      position: absolute;
      top: 16px;
      right: 16px;
      display: flex;
      gap: 8px;
      z-index: 2;
    }
    .toolbar button {
      border: 1px solid var(--line);
      background: var(--panel);
      color: var(--text);
      border-radius: 8px;
      padding: 8px 10px;
      cursor: pointer;
      font-size: 14px;
    }
    svg {
      width: 100%;
      height: 100vh;
      display: block;
      cursor: grab;
      background:
        radial-gradient(circle at center, rgba(37, 99, 235, 0.06), transparent 45%),
        linear-gradient(#ffffff, #f8fafc);
    }
    svg.dragging {
      cursor: grabbing;
    }
    .edge {
      stroke: var(--edge);
      stroke-linecap: round;
      opacity: 0.55;
    }
    .edge.active {
      stroke: var(--edge-hot);
      opacity: 0.95;
    }
    .edge.faded, .node.faded, .node-label.faded, .edge-label.faded {
      opacity: 0.12;
    }
    .node {
      fill: var(--blue);
      stroke: var(--blue-dark);
      stroke-width: 2;
      cursor: pointer;
    }
    .node.active {
      fill: var(--edge-hot);
      stroke: #c2410c;
    }
    .node-label, .edge-label {
      pointer-events: none;
      user-select: none;
    }
    .node-label {
      font-size: 18px;
      fill: var(--text);
      text-anchor: middle;
    }
    .edge-label {
      font-size: 15px;
      fill: var(--muted);
      text-anchor: middle;
    }
    @media (max-width: 900px) {
      .app {
        grid-template-columns: 1fr;
      }
      .sidebar {
        border-right: 0;
        border-bottom: 1px solid var(--line);
      }
      svg {
        height: 75vh;
      }
    }
  </style>
</head>
<body>
  <div class="app">
    <aside class="sidebar">
      <h1>Shared Extension Graph</h1>
      <p>Click a node to highlight its neighbors. Hover an edge to inspect the shared instruction count.</p>
      <input id="search" type="text" placeholder="Filter extension tag">
      <div class="stats">
        <div><strong>Nodes:</strong> <span id="node-count"></span></div>
        <div><strong>Edges:</strong> <span id="edge-count"></span></div>
      </div>
      <div class="details" id="details">
        <strong>Selection</strong>
        <div>Nothing selected.</div>
      </div>
    </aside>
    <main class="canvas-wrap">
      <div class="toolbar">
        <button id="zoom-in" type="button">Zoom in</button>
        <button id="zoom-out" type="button">Zoom out</button>
        <button id="reset" type="button">Reset</button>
      </div>
      <svg id="graph" viewBox="0 0 ${width} ${height}">
        <g id="viewport"></g>
      </svg>
    </main>
  </div>
  <script>
    const graphData = ${payload};
    const svg = document.getElementById('graph');
    const viewport = document.getElementById('viewport');
    const details = document.getElementById('details');
    const search = document.getElementById('search');
    const nodeCount = document.getElementById('node-count');
    const edgeCount = document.getElementById('edge-count');
    const zoomIn = document.getElementById('zoom-in');
    const zoomOut = document.getElementById('zoom-out');
    const reset = document.getElementById('reset');

    nodeCount.textContent = graphData.nodes.length;
    edgeCount.textContent = graphData.edges.length;

    const state = {
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      dragging: false,
      dragStartX: 0,
      dragStartY: 0,
      selectedNode: null,
      hoveredEdge: null,
      query: '',
    };

    const nodeMap = new Map(graphData.nodes.map((node) => [node.id, node]));
    const neighbors = new Map();
    graphData.nodes.forEach((node) => neighbors.set(node.id, new Set()));
    graphData.edges.forEach((edge) => {
      neighbors.get(edge.from).add(edge.to);
      neighbors.get(edge.to).add(edge.from);
    });

    function updateViewport() {
      viewport.setAttribute(
        'transform',
        'translate(' + state.offsetX + ' ' + state.offsetY + ') scale(' + state.scale + ')'
      );
    }

    function make(tag, attrs) {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
      return el;
    }

    function render() {
      viewport.innerHTML = '';
      const query = state.query.toLowerCase();

      graphData.edges.forEach((edge) => {
        const from = nodeMap.get(edge.from);
        const to = nodeMap.get(edge.to);
        const activeNode =
          state.selectedNode &&
          (edge.from === state.selectedNode || edge.to === state.selectedNode);
        const activeEdge =
          state.hoveredEdge &&
          state.hoveredEdge.from === edge.from &&
          state.hoveredEdge.to === edge.to;
        const matchesQuery =
          !query || edge.from.toLowerCase().includes(query) || edge.to.toLowerCase().includes(query);

        const line = make('line', {
          x1: from.x,
          y1: from.y,
          x2: to.x,
          y2: to.y,
          'stroke-width': (1 + edge.count / 3).toFixed(2),
          class: 'edge' +
            (activeNode || activeEdge ? ' active' : '') +
            (matchesQuery ? '' : ' faded'),
        });

        line.addEventListener('mouseenter', () => {
          state.hoveredEdge = edge;
          showEdgeDetails(edge);
          render();
        });

        line.addEventListener('mouseleave', () => {
          state.hoveredEdge = null;
          if (state.selectedNode) {
            showNodeDetails(state.selectedNode);
          } else {
            clearDetails();
          }
          render();
        });

        viewport.appendChild(line);

        const label = make('text', {
          x: (from.x + to.x) / 2,
          y: (from.y + to.y) / 2,
          class: 'edge-label' + (matchesQuery ? '' : ' faded'),
        });
        label.textContent = edge.count;
        viewport.appendChild(label);
      });

      graphData.nodes.forEach((node) => {
        const isSelected = state.selectedNode === node.id;
        const isNeighbor = state.selectedNode && neighbors.get(state.selectedNode).has(node.id);
        const matchesQuery = !query || node.id.toLowerCase().includes(query);

        const circle = make('circle', {
          cx: node.x,
          cy: node.y,
          r: 28,
          class: 'node' +
            (isSelected || isNeighbor ? ' active' : '') +
            (matchesQuery || isSelected || isNeighbor ? '' : ' faded'),
        });

        circle.addEventListener('click', () => {
          state.selectedNode = state.selectedNode === node.id ? null : node.id;
          state.hoveredEdge = null;
          if (state.selectedNode) {
            showNodeDetails(state.selectedNode);
          } else {
            clearDetails();
          }
          render();
        });

        viewport.appendChild(circle);

        const label = make('text', {
          x: node.x,
          y: node.y + 50,
          class: 'node-label' +
            (matchesQuery || isSelected || isNeighbor ? '' : ' faded'),
        });
        label.textContent = node.id;
        viewport.appendChild(label);
      });
    }

    function showNodeDetails(nodeId) {
      const linked = graphData.edges
        .filter((edge) => edge.from === nodeId || edge.to === nodeId)
        .sort((a, b) => b.count - a.count);

      const rows = linked
        .map((edge) => {
          const other = edge.from === nodeId ? edge.to : edge.from;
          return '<div><strong>' + other + '</strong>: ' + edge.count + ' shared instructions</div>';
        })
        .join('');

      details.innerHTML =
        '<strong>' + nodeId + '</strong>' +
        '<div>Connected extensions: ' + linked.length + '</div>' +
        rows;
    }

    function showEdgeDetails(edge) {
      details.innerHTML =
        '<strong>' + edge.from + ' -- ' + edge.to + '</strong>' +
        '<div>Shared instructions: ' + edge.count + '</div>' +
        '<div>' + edge.instructions.slice(0, 20).join(', ') + '</div>';
    }

    function clearDetails() {
      details.innerHTML = '<strong>Selection</strong><div>Nothing selected.</div>';
    }

    search.addEventListener('input', (event) => {
      state.query = event.target.value.trim();
      render();
    });

    zoomIn.addEventListener('click', () => {
      state.scale = Math.min(state.scale * 1.2, 4);
      updateViewport();
    });

    zoomOut.addEventListener('click', () => {
      state.scale = Math.max(state.scale / 1.2, 0.4);
      updateViewport();
    });

    reset.addEventListener('click', () => {
      state.scale = 1;
      state.offsetX = 0;
      state.offsetY = 0;
      updateViewport();
    });

    svg.addEventListener('mousedown', (event) => {
      state.dragging = true;
      state.dragStartX = event.clientX - state.offsetX;
      state.dragStartY = event.clientY - state.offsetY;
      svg.classList.add('dragging');
    });

    window.addEventListener('mousemove', (event) => {
      if (!state.dragging) {
        return;
      }
      state.offsetX = event.clientX - state.dragStartX;
      state.offsetY = event.clientY - state.dragStartY;
      updateViewport();
    });

    window.addEventListener('mouseup', () => {
      state.dragging = false;
      svg.classList.remove('dragging');
    });

    svg.addEventListener('wheel', (event) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.1 : 0.9;
      state.scale = Math.min(Math.max(state.scale * factor, 0.4), 4);
      updateViewport();
    }, { passive: false });

    updateViewport();
    render();
  </script>
</body>
</html>
`;
}

export function printTier1(result) {
  console.log(`Total instructions: ${result.totalInstructions}`);
  console.log(`Total extension tags: ${result.totalExtensionTags}`);
  console.log('\nExtension summary:\n');

  for (const tag of result.sortedTags) {
    const instructions = result.extensions[tag];
    console.log(`${tag} | ${instructions.length} instructions | e.g. ${instructions[0]}`);
  }

  console.log('\nInstructions that appear in more than one extension:\n');

  for (const instr of result.sharedInstructions) {
    console.log(`${instr.name} | ${instr.extensions.join(', ')}`);
  }
}

export function runTier1(instrDict) {
  const result = analyzeTier1(instrDict);
  printTier1(result);
  return result;
}
