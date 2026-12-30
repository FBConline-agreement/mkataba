// FBC one-time agreement links. Run setup() once, then deploy as a Web app.
const SITE = 'PASTE_YOUR_WEBSITE_ADDRESS_HERE';
const store = () => PropertiesService.getScriptProperties();
const reply = status => ContentService.createTextOutput(JSON.stringify({ status })).setMimeType(ContentService.MimeType.JSON);

function setup() {
  if (!SITE.startsWith('https://')) throw new Error('Put your website address in SITE first');
  // Running this again does not add more links
  let codes = Object.keys(store().getProperties()).filter(k => k.startsWith('c_')).map(k => k.slice(2));
  while (codes.length < 15) {
    const code = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    store().setProperty('c_' + code, 'new');
    codes.push(code);
  }
  const base = SITE.replace(/\/?$/, '/');
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'FBC: 15 one-time links',
    codes.map((c, i) => (i + 1) + '. ' + base + '?code=' + c + (store().getProperty('c_' + c) === 'new' ? '' : ' (USED)')).join('\n'));
}

function doGet(e) {
  const v = store().getProperty('c_' + e.parameter.code);
  return reply(v === 'new' ? 'ok' : v ? 'used' : 'bad');
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const v = store().getProperty('c_' + d.code);
    if (!v) return reply('bad');
    if (v !== 'new') return reply(v === d.id ? 'saved' : 'used'); // same attempt retried
    if (!/^[A-F0-9]{8}$/.test(d.id) || d.pdf.length > 3000000) return reply('bad');
    const bytes = Utilities.base64Decode(d.pdf);
    if (String.fromCharCode.apply(null, bytes.slice(0, 4)) !== '%PDF') return reply('bad');
    const folders = DriveApp.getFoldersByName('FBC Agreements');
    const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('FBC Agreements');
    const file = folder.createFile(Utilities.newBlob(bytes, 'application/pdf', 'FBC-' + d.id + '.pdf'));
    store().setProperty('c_' + d.code, d.id);
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'FBC: agreement signed (' + d.id + ')',
      'Download the signed agreement:\n' + file.getUrl());
    return reply('saved');
  } finally {
    lock.releaseLock();
  }
}
