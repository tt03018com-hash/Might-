// Pure subtitle processing for classic browser scripts and Node.js.
const SubShift = (() => {
  'use strict';

  const timing = /^([ \t]*)(\S+)([ \t]*-->[ \t]*)(\S+)([ \t].*)?$/;
  const invalid = (line, message) => {
    throw new Error(`第 ${line + 1} 行：${message}`);
  };

  function shiftTime(token, offset, vtt, line) {
    const parts = /^(?:(\d+):)?(\d{2}):(\d{2})([,.])(\d{3})$/.exec(token);
    if (!parts) invalid(line, '时间码格式不正确。');
    const [, hours = '', minutes, seconds, separator, millis] = parts;
    if (vtt && (separator !== '.' || hours.length === 1)) {
      invalid(line, 'WebVTT 时间码应为 MM:SS.mmm 或 HH:MM:SS.mmm。');
    }
    if (!vtt && !hours) invalid(line, 'SRT 时间码应为 HH:MM:SS,mmm。');
    if (+minutes > 59 || +seconds > 59) invalid(line, '分和秒须在 00 到 59 之间。');

    const original = +hours * 3600000 + +minutes * 60000 + +seconds * 1000 + +millis;
    const shifted = original + offset;
    if (!Number.isSafeInteger(original) || !Number.isSafeInteger(shifted)) {
      invalid(line, '时间超出可处理的范围。');
    }

    // Keep the source's hours width and decimal separator, even for a zero shift.
    function print(ms) {
      const pad = (n, width = 2) => String(n).padStart(width, '0');
      const h = Math.floor(ms / 3600000);
      const prefix = hours || h ? pad(h, hours.length || 2) + ':' : '';
      return prefix + pad(Math.floor(ms / 60000) % 60) + ':' +
        pad(Math.floor(ms / 1000) % 60) + separator + pad(ms % 1000, 3);
    }
    return { original, shifted, print };
  }

  function shift(text, offset) {
    if (typeof text !== 'string' || !text.trim()) throw new Error('请提供非空的字幕文本。');
    if (!Number.isSafeInteger(offset)) throw new Error('偏移量必须是安全范围内的整数毫秒数。');

    // Retain each original line ending separately, including mixed CRLF and LF.
    const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
    const chunks = text.slice(bom.length).split(/(\r\n?|\n)/);
    const lines = chunks.filter((_, index) => index % 2 === 0);
    const cues = [];
    let clamped = 0;
    let i = 0;
    while (i < lines.length && !lines[i].trim()) i++;
    const vtt = /^WEBVTT(?:[ \t]|$)/.test(lines[i]);
    if (vtt) {
      while (i < lines.length && lines[i].trim()) {
        if (lines[i].includes('-->')) invalid(i, 'WEBVTT 文件头与第一条字幕之间需要空行。');
        i++;
      }
    }

    while (i < lines.length) {
      if (!lines[i].trim()) { i++; continue; }
      let row = i;
      while (i < lines.length && lines[i].trim()) i++;
      if (vtt && /^(?:NOTE(?:[ \t]|$)|(?:STYLE|REGION)[ \t]*$)/.test(lines[row])) continue;

      // Only the first line, or the line following a cue identifier, may set timing.
      if (vtt ? !lines[row].includes('-->') : /^\d+$/.test(lines[row].trim())) row++;
      if (row === i) invalid(row - 1, '字幕标识后缺少时间轴。');
      const match = timing.exec(lines[row]);
      if (!match) invalid(row, '缺少有效的时间轴，请用 --> 分隔开始和结束时间。');
      const [, indent, left, arrow, right, settings = ''] = match;
      const a = shiftTime(left, offset, vtt, row);
      const b = shiftTime(right, offset, vtt, row);
      const start = a.original;
      const end = b.original;
      if (end <= start) invalid(row, '结束时间必须晚于开始时间。');
      if (a.shifted < 0) clamped++;
      const newStart = Math.max(0, a.shifted);
      const newEnd = Math.max(newStart + 1, b.shifted);
      chunks[row * 2] = indent + a.print(newStart) + arrow + b.print(newEnd) + settings;

      const body = chunks.slice(2 * (row + 1), 2 * i - 1).join('');
      let previous = start;
      for (let j = row + 1; j < i; j++) {
        if (/^\s*\d+:[\d:]+[,.]\d+\s*-->/.test(lines[j])) {
          invalid(j, '相邻字幕之间需要空行。');
        }
        if (!vtt) continue;
        chunks[j * 2] = lines[j].replace(/<((?:\d+:)?\d+:\d+[.,]\d+)>/g, (_, token) => {
          const tag = shiftTime(token, offset, true, j);
          if (tag.original <= previous || tag.original >= end) {
            invalid(j, '行内时间码必须依次递增，且在字幕起止时间之间。');
          }
          previous = tag.original;
          // Tags clipped to the cue start are no longer valid. Keep the words.
          return tag.shifted <= newStart ? '' : '<' + tag.print(tag.shifted) + '>';
        });
      }
      cues.push({ start, end, newStart, newEnd, body });
    }
    if (!cues.length) throw new Error('未找到有效的 SRT 或 WebVTT 字幕。');
    return { text: bom + chunks.join(''), format: vtt ? 'vtt' : 'srt', cues, clamped };
  }

  return { shift };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = SubShift;
