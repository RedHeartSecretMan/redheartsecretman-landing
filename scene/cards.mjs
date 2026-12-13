import { createCanvas } from './textures.mjs';

// Film-frame artwork for each public project. The art is illustrative: it shows
// what a project does without inventing screenshots or benchmark numbers.
// Layout on the 1024 x 640 frame: header band (y < 180), key/value column on the
// left (x < 470), illustration panel on the right (x 520-968, y 200-500), tags last.
export const CARD_WIDTH = 1024;
export const CARD_HEIGHT = 640;

const SERIF = '"STIX Two Text", "Songti SC", Georgia, serif';
const SANS = '"Helvetica Neue", "PingFang SC", Arial, sans-serif';
const MONO = '"VT323", "SFMono-Regular", Menlo, monospace';
const PANEL = { x: 520, y: 200, width: 448, height: 300 };

const roundRect = (context, x, y, width, height, radius) => {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
};

function frame(context, theme, project) {
  const { width, height } = context.canvas;
  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, theme.from);
  background.addColorStop(1, theme.to);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  context.fillStyle = theme.muted;
  context.font = `500 22px ${SANS}`;
  context.letterSpacing = '4px';
  context.fillText(`${project.number}  /  ${project.type}`, 56, 72);
  context.letterSpacing = '0px';
  let size = 78;
  context.font = `500 ${size}px ${SERIF}`;
  while (context.measureText(project.title).width > width - 112 && size > 40) {
    size -= 2;
    context.font = `500 ${size}px ${SERIF}`;
  }
  context.fillStyle = theme.ink;
  context.fillText(project.title, 52, 152);
  let x = 56;
  context.font = `500 20px ${SANS}`;
  context.letterSpacing = '2px';
  for (const tag of project.tags) {
    const label = tag.toUpperCase();
    const chip = context.measureText(label).width + 32;
    roundRect(context, x, height - 92, chip, 40, 20);
    context.strokeStyle = theme.muted;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = theme.ink;
    context.fillText(label, x + 16, height - 65);
    x += chip + 14;
  }
  context.letterSpacing = '0px';
}

function facts(context, theme, rows) {
  context.font = `32px ${MONO}`;
  rows.forEach(([key, value], index) => {
    context.fillStyle = theme.muted;
    context.fillText(key, 58, 272 + index * 54);
    context.fillStyle = theme.ink;
    context.fillText(value, 196, 272 + index * 54);
  });
}

function panel(context, fill) {
  roundRect(context, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  context.fillStyle = fill;
  context.fill();
}

function inference(context, theme) {
  panel(context, 'rgba(0,0,0,.44)');
  for (const [index, color] of ['#ff6b5a', '#ffbf47', '#5fd18b'].entries()) {
    context.beginPath();
    context.arc(PANEL.x + 32 + index * 26, PANEL.y + 30, 8, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }
  context.font = `30px ${MONO}`;
  [
    ['$ cargo run --release -- serve', theme.ink],
    ['> candle + cuda kernels', theme.muted],
    ['> continuous batching', theme.muted],
    ['> paged kv cache', theme.muted],
    ['ready_', theme.accent],
  ].forEach(([text, color], index) => {
    context.fillStyle = color;
    context.fillText(text, PANEL.x + 28, PANEL.y + 88 + index * 44);
  });
  facts(context, theme, [['runtime', 'Rust'], ['kernels', 'CUDA'], ['cache', 'KV paging']]);
}

function graph(context, theme) {
  panel(context, 'rgba(0,0,0,.28)');
  const nodes = [
    [590, 270, 'done'], [590, 430, 'done'], [740, 350, 'done'],
    [740, 450, 'run'], [895, 270, 'wait'], [895, 420, 'wait'],
  ];
  const edges = [[0, 2], [1, 2], [1, 3], [2, 4], [3, 5], [2, 5]];
  context.lineWidth = 4;
  context.strokeStyle = 'rgba(160,240,214,.45)';
  for (const [from, to] of edges) {
    const [x1, y1] = nodes[from];
    const [x2, y2] = nodes[to];
    context.beginPath();
    context.moveTo(x1, y1);
    context.bezierCurveTo((x1 + x2) / 2, y1, (x1 + x2) / 2, y2, x2, y2);
    context.stroke();
  }
  const fill = { done: theme.accent, run: '#ffd37a', wait: 'rgba(255,255,255,.18)' };
  context.font = `28px ${MONO}`;
  nodes.forEach(([x, y, state], index) => {
    context.beginPath();
    context.arc(x, y, 30, 0, Math.PI * 2);
    context.fillStyle = fill[state];
    context.fill();
    context.fillStyle = state === 'wait' ? theme.ink : '#08130f';
    context.fillText(`T${index + 1}`, x - 13, y + 8);
  });
  facts(context, theme, [['ticket', 'approved'], ['agent', 'implement'], ['verify', 'accept']]);
}

function research(context, theme) {
  panel(context, 'rgba(255,255,255,.4)');
  context.strokeStyle = 'rgba(43,33,24,.14)';
  context.lineWidth = 2;
  for (let y = PANEL.y + 50; y < PANEL.y + PANEL.height; y += 60) {
    context.beginPath();
    context.moveTo(PANEL.x + 24, y);
    context.lineTo(PANEL.x + PANEL.width - 24, y);
    context.stroke();
  }
  let price = 350;
  for (let candle = 0; candle < 13; candle += 1) {
    const swing = Math.sin(candle * 1.7) * 40 + Math.cos(candle * 0.6) * 18;
    const open = price;
    const close = Math.min(450, Math.max(250, price - swing));
    const up = close < open;
    const x = PANEL.x + 34 + candle * 30;
    context.strokeStyle = up ? '#c8372d' : '#2f8a57';
    context.fillStyle = context.strokeStyle;
    context.beginPath();
    context.moveTo(x + 8, Math.min(open, close) - 18);
    context.lineTo(x + 8, Math.max(open, close) + 18);
    context.stroke();
    context.fillRect(x, Math.min(open, close), 16, Math.max(6, Math.abs(close - open)));
    price = close;
  }
  facts(context, theme, [['security', 'identity'], ['as of', 'timestamp'], ['source', 'provenance']]);
}

function subtitles(context, theme) {
  roundRect(context, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  const screen = context.createLinearGradient(PANEL.x, PANEL.y, PANEL.x + PANEL.width, PANEL.y + PANEL.height);
  screen.addColorStop(0, '#2b2661');
  screen.addColorStop(1, '#0c0a1f');
  context.fillStyle = screen;
  context.fill();
  const centerX = PANEL.x + PANEL.width / 2;
  context.beginPath();
  context.moveTo(centerX - 22, 262);
  context.lineTo(centerX - 22, 326);
  context.lineTo(centerX + 30, 294);
  context.closePath();
  context.fillStyle = 'rgba(255,255,255,.75)';
  context.fill();
  context.fillStyle = 'rgba(255,255,255,.2)';
  context.fillRect(PANEL.x + 28, 474, PANEL.width - 56, 6);
  context.fillStyle = theme.accent;
  context.fillRect(PANEL.x + 28, 474, 170, 6);
  context.textAlign = 'center';
  context.font = `500 26px ${SANS}`;
  context.fillStyle = '#ffffff';
  context.fillText('Hello, world.', centerX, 392);
  context.fillStyle = '#ffe9a8';
  context.fillText('\u4f60\u597d\uff0c\u4e16\u754c\u3002', centerX, 430);
  context.textAlign = 'left';
  facts(context, theme, [['player', 'PotPlayer'], ['engine', 'LLM / JSON'], ['mode', 'real time']]);
}

const DESIGNS = {
  'vllm-oxide': { theme: { from: '#26130c', to: '#0d0807', ink: '#ffe6d6', muted: 'rgba(255,214,190,.6)', accent: '#ff8a4c' }, draw: inference },
  'dag-skill': { theme: { from: '#0f251f', to: '#060d0b', ink: '#dffbf1', muted: 'rgba(190,240,222,.6)', accent: '#5ee0b4' }, draw: graph },
  'a-share-research-skill': { theme: { from: '#f3ecdc', to: '#e0d2b7', ink: '#2b2118', muted: 'rgba(43,33,24,.58)', accent: '#c8372d' }, draw: research },
  'any-translate': { theme: { from: '#1b1738', to: '#08071a', ink: '#ece9ff', muted: 'rgba(214,208,255,.6)', accent: '#a59bff' }, draw: subtitles },
};

export function paintProjectCard(project, canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT)) {
  const design = DESIGNS[project.title];
  const context = canvas.getContext('2d');
  context.save();
  frame(context, design.theme, project);
  design.draw(context, design.theme);
  context.restore();
  return canvas;
}
