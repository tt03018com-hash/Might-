'use strict';
const $ = id => document.getElementById(id);
const demoText = `
1
00:00:01,200 --> 00:00:03,400
听，雨停了。
Listen. The rain has stopped.

2
00:00:04,050 --> 00:00:06,800
我们走到车站要多久？
How long is the walk to the station?

3
00:00:07,000 --> 00:00:09,050
过了桥就到了。
It's just across the bridge.

4
00:00:10,400 --> 00:00:13,500
那我们还有时间买杯咖啡。
Then we have time for coffee.
`.trimStart();

let source = null;
let result = null;
let request = 0;
const field = $('offset');
const list = $('list');
const choose = $('choose');
const download = $('download');
const empty = list.firstElementChild;

function offset() {
  const raw = field.value.trim().replace('−', '-');
  if (!/^[+-]?(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(raw)) return NaN;
  const ms = Math.round(Number(raw) * 1000);
  return Math.abs(ms) <= 86400000 ? ms : NaN;
}

function stamp(ms) {
  const pad = (n, digits = 2) => String(n).padStart(digits, '0');
  return pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms / 60000) % 60) +
    ':' + pad(Math.floor(ms / 1000) % 60) + '.' + pad(ms % 1000, 3);
}

function line(parent, css, text) {
  const el = document.createElement('div');
  el.className = css;
  el.textContent = text;
  parent.append(el);
  return el;
}

function render() {
  const ms = offset();
  result = null;
  download.disabled = true;
  $('message').textContent = '';
  $('count').textContent = source ? '未预览' : '未导入';
  field.setAttribute('aria-invalid', String(!Number.isFinite(ms)));
  if (!Number.isFinite(ms)) {
    list.replaceChildren(empty);
    $('message').textContent = '请输入 ±86400 秒以内的数值，最多三位小数。';
    return;
  }
  if (!source) return;
  try {
    result = SubShift.shift(source.text, ms);
  } catch (e) {
    list.replaceChildren(empty);
    $('message').textContent = e.message;
    return;
  }
  $('count').textContent = result.cues.length + ' 条';
  if (result.clamped) {
    $('message').textContent = result.clamped + ' 条字幕移到了零点之前，开始时间已设为 0，完全越界的字幕仅保留 1 毫秒。';
  }
  const view = document.createDocumentFragment();
  for (const [i, cue] of result.cues.slice(0, 100).entries()) {
    const item = line(view, 'item', '');
    line(item, 'num', String(i + 1).padStart(2, '0'));
    const content = line(item, 'content', '');
    line(content, 'old', '原 ' + stamp(cue.start) + ' → ' + stamp(cue.end));
    line(content, 'time', stamp(cue.newStart) + ' → ' + stamp(cue.newEnd));
    line(content, 'body', cue.body);
  }
  if (result.cues.length > 100) line(view, 'item small', '仅预览前 100 条，下载包含全部字幕。');
  list.replaceChildren(view);
  download.disabled = false;
}

function adjust(ms) {
  field.value = (ms / 1000).toFixed(3);
  render();
}
field.oninput = render;
$('reset').onclick = () => adjust(0);
$('minus').dataset.ms = '-100';
$('plus').dataset.ms = '100';
for (const button of document.querySelectorAll('[data-ms]')) {
  button.onclick = () => adjust((offset() || 0) + Number(button.dataset.ms));
}

function load(name, text, encoding) {
  source = { name, text };
  $('name').textContent = name;
  $('meta').textContent = encoding + ' · 点击更换文件';
  list.scrollTop = 0;
  adjust(0);
}

$('demo').onclick = () => {
  request++;
  load('example.srt', demoText, '示例');
};

async function openFile(file) {
  if (!file) return;
  const id = ++request;
  source = result = null;
  list.replaceChildren(empty);
  download.disabled = true;
  $('count').textContent = '未导入';
  $('name').textContent = file.name;
  $('meta').textContent = '点击更换文件';
  $('message').textContent = '';
  try {
    if (!/\.(srt|vtt)$/i.test(file.name)) throw Error('请使用 .srt 或 .vtt 文件。');
    if (file.size > 5 * 1024 * 1024) throw Error('请选择不超过 5 MiB 的文件。');
    const bytes = await file.arrayBuffer();
    if (id !== request) return;
    let encoding = 'UTF-8';
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
      encoding = 'GB18030';
      text = new TextDecoder('gb18030', { fatal: true }).decode(bytes);
    }
    load(file.name, text, encoding);
  } catch (e) {
    if (id === request) $('message').textContent = e instanceof TypeError ?
      '无法解码，请先将字幕另存为 UTF-8。' : e.message;
  }
}

choose.onclick = () => $('file').click();
$('file').onchange = event => {
  openFile(event.target.files[0]);
  event.target.value = '';
};
choose.ondragover = e => { e.preventDefault(); choose.classList.add('over'); };
choose.ondragleave = () => choose.classList.remove('over');
choose.ondrop = e => {
  e.preventDefault();
  choose.classList.remove('over');
  openFile(e.dataTransfer.files[0]);
};
download.onclick = () => {
  if (!result) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([result.text], { type: 'text/plain;charset=utf-8' }));
  link.download = source.name.replace(/\.[^.]+$/, '') + '.shifted.' + result.format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
