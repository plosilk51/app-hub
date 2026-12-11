/** The Google Apps Script the user pastes into script.google.com once. Kept here so the app can copy it. */
export const DRIVE_SCRIPT = `// Life Board → Google Doc sync. Runs in your own Google account.
// Setup: paste this into a new project at script.google.com, then
// Deploy > New deployment > type "Web app" > Execute as "Me" > Who has access "Anyone" > Deploy.
// Allow access when asked, copy the Web app URL (ends in /exec) and paste it into Life Board.
// Google will ask to let it manage your Docs; it only ever opens and rewrites the one Doc it creates ("Life Board").
// Keep the URL private: anyone who has it could overwrite that Doc (nothing else).

const DOC_NAME = 'Life Board';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    const markdown = String(body.markdown || '');
    const images = Array.isArray(body.images) ? body.images : [];
    const doc = getDoc_();
    writeDoc_(doc, markdown, images);
    return json_({ ok: true, docUrl: doc.getUrl() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('Life Board sync is running.');
}

function getDoc_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('docId');
  if (id) {
    try {
      return DocumentApp.openById(id);
    } catch (err) {
      // The Doc was deleted: make a new one.
    }
  }
  const doc = DocumentApp.create(DOC_NAME);
  props.setProperty('docId', doc.getId());
  return doc;
}

function writeDoc_(doc, markdown, images) {
  const body = doc.getBody();
  body.clear();
  const headings = [DocumentApp.ParagraphHeading.HEADING1, DocumentApp.ParagraphHeading.HEADING2, DocumentApp.ParagraphHeading.HEADING3];
  const lines = markdown.replace(/\\s+$/, '').split('\\n');
  lines.push('', 'Last synced ' + new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC.');
  const width = body.getPageWidth() - body.getMarginLeft() - body.getMarginRight();
  lines.forEach(function (line, i) {
    const pic = /^\\{\\{picture (\\d+)\\}\\}$/.exec(line);
    if (pic) {
      const data = images[Number(pic[1])];
      if (data) {
        const img = body.appendImage(Utilities.newBlob(Utilities.base64Decode(data), 'image/png', 'board.png'));
        const w = Math.min(width, img.getWidth());
        img.setHeight(Math.round((img.getHeight() * w) / img.getWidth())).setWidth(w);
      }
      return;
    }
    const m = /^(#{1,3}) (.*)$/.exec(line);
    const p = i === 0 ? body.getParagraphs()[0].setText(m ? m[2] : line) : body.appendParagraph(m ? m[2] : line);
    p.setHeading(m ? headings[m[1].length - 1] : DocumentApp.ParagraphHeading.NORMAL);
  });
  doc.saveAndClose();
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
`;
