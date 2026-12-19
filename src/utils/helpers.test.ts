import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dobFormat,
  validDob,
  isCreatorQuery,
  isImageIntent,
  needsFreshWebSearch,
  extractStandaloneHtmlBlock,
  extractCanvasAppTitle,
  stripMarkdownForSpeech,
  chunkSpeechText,
  sanitizeSvg,
  safeSlug,
  isSafeHttpUrl,
} from './helpers';

test('dobFormat auto-inserts slashes and caps digits', () => {
  assert.equal(dobFormat('12'), '12/');
  assert.equal(dobFormat('12', true), '12');
  assert.equal(dobFormat('1205'), '12/05/');
  assert.equal(dobFormat('12052000'), '12/05/2000');
  assert.equal(dobFormat('1205200099'), '12/05/2000');
});

test('validDob validates real past dates only', () => {
  assert.equal(validDob('15/08/1998'), true);
  assert.equal(validDob('31/02/2000'), false);
  assert.equal(validDob('01/01/2099'), false);
  assert.equal(validDob('1998-08-15'), false);
});

test('isCreatorQuery detects English and Hindi/Hinglish queries', () => {
  assert.equal(isCreatorQuery('Who made you?'), true);
  assert.equal(isCreatorQuery('tumhe kisne banaya'), true);
  assert.equal(isCreatorQuery('तुम्हें किसने बनाया है'), true);
  assert.equal(isCreatorQuery('Write a Python sort function'), false);
});

test('isImageIntent respects active mode and natural prompts', () => {
  assert.equal(isImageIntent('a mountain sunrise', 'image'), true);
  assert.equal(isImageIntent('create a logo', 'canvas'), false);
  assert.equal(isImageIntent('generate a cool wallpaper', null), true);
  assert.equal(isImageIntent('मुझे एक तस्वीर बना दो', null), true);
  assert.equal(isImageIntent('explain gravity', null), false);
});

test('needsFreshWebSearch detects time-sensitive keywords', () => {
  assert.equal(needsFreshWebSearch('today weather in Delhi'), true);
  assert.equal(needsFreshWebSearch('aaj ki news'), true);
  assert.equal(needsFreshWebSearch('what is 2 + 2'), false);
});

test('extractStandaloneHtmlBlock and title extraction', () => {
  const sample = 'Here is your app:\n```html\n<!DOCTYPE html><html><head><title>Orbit Timer</title></head><body><h1>Hi</h1></body></html>\n```';
  const html = extractStandaloneHtmlBlock(sample);
  assert.ok(html.includes('<title>Orbit Timer</title>'));
  assert.equal(extractCanvasAppTitle(html), 'Orbit Timer');
  assert.equal(extractCanvasAppTitle('<html><title>Document</title></html>', 'My Chat'), 'My Chat');
});

test('stripMarkdownForSpeech and chunkSpeechText', () => {
  const stripped = stripMarkdownForSpeech('# Hello\n**World** `code` ```js\nconsole.log(1)\n```');
  assert.ok(stripped.includes('Hello World code'));
  assert.ok(stripped.includes('Code block omitted.'));
  const chunks = chunkSpeechText('One two three. Four five six. Seven eight nine.', 22);
  assert.ok(chunks.length >= 2);
});

test('sanitizeSvg strips scripts, foreignObject, and event handlers', () => {
  const dirty = '<svg onload="alert(1)"><script>bad()</script><foreignObject>x</foreignObject><circle r="5" onclick="evil()"/></svg>';
  const clean = sanitizeSvg(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('foreignObject'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean.includes('onload'), false);
  assert.ok(clean.includes('<circle r="5"'));
});

test('safeSlug and isSafeHttpUrl', () => {
  assert.equal(safeSlug('My Cool App!'), 'my-cool-app');
  assert.equal(isSafeHttpUrl('https://example.com'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
});
