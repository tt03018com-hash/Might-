'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { shift } = require('./core.js');

const srt = '\uFEFF1\r\n00:59:59,940 --> 01:00:01,200\n你好！\r\nHello!\r\n\r\n' +
  '2\n01:00:02.000 --> 01:00:03.005\n<i>再见</i>';

test('SRT 跨小时平移，保留 BOM、混合换行、毫秒分隔符和结尾', () => {
  const result = shift(srt, 75);
  assert.equal(result.format, 'srt');
  assert.equal(result.clamped, 0);
  assert.equal(result.text, '\uFEFF1\r\n01:00:00,015 --> 01:00:01,275\n你好！\r\nHello!\r\n\r\n' +
    '2\n01:00:02.075 --> 01:00:03.080\n<i>再见</i>');
  assert.equal(result.cues.length, 2);
  assert.deepEqual(result.cues[0], {
    start: 3599940, end: 3601200, newStart: 3600015, newEnd: 3601275, body: '你好！\r\nHello!'
  });
  assert.equal(result.cues[1].body, '<i>再见</i>');
  assert.equal(shift(result.text, -75).text, srt);
});

test('无序号 SRT 的部分截断、完全截断及恰好从零开始', () => {
  const input = '00:00:00,200 --> 00:00:00,700\nA\n\n' +
    '00:00:00,800 --> 00:00:01,250\nB\n\n' +
    '00:00:01,000 --> 00:00:02,000\nC\n';
  const result = shift(input, -1000);
  assert.equal(result.clamped, 2);
  assert.equal(result.text, '00:00:00,000 --> 00:00:00,001\nA\n\n' +
    '00:00:00,000 --> 00:00:00,250\nB\n\n' +
    '00:00:00,000 --> 00:00:01,000\nC\n');
  assert.deepEqual(result.cues.map(c => [c.newStart, c.newEnd]), [[0, 1], [0, 250], [0, 1000]]);
});

const header = '\uFEFFWEBVTT - 演示\nLanguage: zh\n\n' +
  'STYLE\n::cue { color: lime }\n\n' +
  'NOTE 旁白\n时间 <00:01.250> 不变\n\n';
const vtt = header + 'scene-a\n00:01.000 --> 00:03.000 align:start position:25%\n' +
  '<v narrator>一<00:01.250>二<00:02.000>三</v>\n';

test('WebVTT 仅平移时间行和正文内的时间标签，保留样式、注释、标识符和布局', () => {
  const result = shift(vtt, 500);
  assert.equal(result.format, 'vtt');
  assert.equal(result.cues.length, 1);
  assert.equal(result.text, header + 'scene-a\n00:01.500 --> 00:03.500 align:start position:25%\n' +
    '<v narrator>一<00:01.750>二<00:02.500>三</v>\n');
});

test('WebVTT 移除到达零点或更早的行内时间标签，保留对应文字', () => {
  for (const offset of [-1250, -1500]) {
    const result = shift(vtt, offset);
    assert.equal(result.clamped, 1);
    assert.ok(result.text.endsWith(offset === -1250
      ? '<v narrator>一二<00:00.750>三</v>\n'
      : '<v narrator>一二<00:00.500>三</v>\n'));
  }
});

test('WebVTT 短时间戳超过一小时后自动补全小时', () => {
  const input = 'WEBVTT\n\n59:59.900 --> 01:00:02.000\n字幕\n';
  assert.equal(shift(input, 100).text, 'WEBVTT\n\n01:00:00.000 --> 01:00:02.100\n字幕\n');
});

test('零偏移逐字保留原始文件', () => {
  for (const input of [srt, vtt]) assert.equal(shift(input, 0).text, input);
});

test('保留行首空格、制表符、坐标和正文里的箭头与时间', () => {
  const input = '  00:00:01,010\t-->  00:00:03,500 X1:5 X2:20\r' +
    '12:30 --> 午餐\r<00:02.300>\r';
  assert.equal(shift(input, 50).text, input.replace('010', '060').replace('500', '550'));
});

test('指明缺少分隔空行或时间标签顺序错误的行号', () => {
  assert.throws(() => shift('00:00:00,300 --> 00:00:01,000\n甲\n2\n' +
    '00:00:01,300 --> 00:00:02,000\n乙', 0), /第 4 行/);
  assert.throws(() => shift('WEBVTT\n\n00:00.000 --> 00:03.000\n' +
    '甲<00:02.000>乙\n丙<00:01.000>丁', 0), /第 5 行/);
});

test('空文件、非法时间、倒置时间及夹杂错误的文件均报告中文错误', () => {
  for (const input of [
    '', '普通文字', 'WEBVTT\n\nNOTE 无字幕\n',
    '1\n00:60:00,000 --> 01:01:00,000\nA',
    '00:00:05,010 --> 00:00:03,900\nB',
    'WEBVTT\n\n00:00.500 --> 00:61.000\nC',
    srt + '\n\n3\n00:00:01,000 --> 未知\nD'
  ]) assert.throws(() => shift(input, 0), /[\u4e00-\u9fff]/);
});

test('拒绝非整数、非数值和超出安全整数范围的偏移', () => {
  for (const ms of [0.5, '100', NaN, Infinity, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => shift(srt, ms));
  }
});
