/* DigiLit trainer app: step-by-step tutorials that can be turned into tasks.

   Choosing one opens the simulation editor with its starting point ready and the
   steps beside the simulator. The trainer follows the steps once and DigiLit
   works out what can be marked, as for any other simulation.

   The steps are written for DigiLit's simulators, in our own words. from/href
   point at the stored lesson each one follows. skill is an official standard. */
(function (D) {
  'use strict';

  function word(lines, more) { return { fileName: 'Document1', doc: D.officeBlank.doc(Object.assign({ paragraphs: lines }, more)) }; }
  function files(extra) { return Object.assign({ '/Desktop': null, '/Documents': null, '/Downloads': null, '/Music': null, '/Pictures': null, '/Videos': null }, extra); }
  var MS = 'Microsoft Digital Literacy', ME = 'trainee@rvnp.ac.ke', OFFICE = 'resources/ms-office.html#';

  D.tutorials = function () { return [
    { title: 'Organise files into folders', skill: 'win11.5', from: MS, href: 'resources/ms-computers.html#engaging-learners-1', env: 'os',
      setup: { flavour: 'win11', fs: files({ '/Documents/notes-week-1.docx': 'notes', '/Documents/notes-week-2.docx': 'notes' }), open: [{ app: 'files', data: { path: '/Documents' } }] },
      prompt: 'In Documents, create a folder called Class notes and move both notes files into it.',
      steps: ['In File Explorer, choose New, then Folder.', 'Type Class notes and choose OK.', 'Click notes-week-1.docx, then the scissors (Cut).', 'Double-click the new folder to open it, then choose Paste.', 'Go back to Documents and do the same for notes-week-2.docx.'] },
    { title: 'Turn on Bluetooth for another device', skill: 'connect.7', from: MS, href: 'resources/ms-computers.html#reinforcing-learning-3', env: 'os',
      setup: { flavour: 'win11', fs: files({}), settings: { bluetooth: false } },
      prompt: 'Turn Bluetooth on so that wireless earphones can be connected to this computer.',
      steps: ['Click the network, sound and battery icons at the right of the taskbar.', 'Choose Bluetooth, so that it is highlighted.'] },

    { title: 'Create and save a document', skill: 'word.1', from: MS, href: OFFICE + 'try-it-yourself-create-your-first-document', env: 'word',
      setup: word(['']), prompt: 'Type one sentence about yourself, then save the document with the name About Me.',
      steps: ['Click on the page and type your sentence.', 'Open the File tab.', 'Choose Save As.', 'Type About Me and choose OK.'] },
    { title: 'Format text', skill: 'word.4', from: MS, href: OFFICE + 'engaging-learners-2', env: 'word',
      setup: word(['Welcome to Orientation Week', 'All new trainees should report to the main hall at 9 a.m.']), prompt: 'Make the first line bold and size 20, and put the second line in italics.',
      steps: ['Click the first line.', 'On the Home tab, choose Bold.', 'Choose 20 in the font size box.', 'Click the second line and choose Italic.'] },
    { title: 'Make a list', skill: 'word.7', from: MS, href: OFFICE + 'try-it-yourself-add-and-format-text', env: 'word',
      setup: word(['How to restart the printer', 'Switch it off at the wall', 'Wait for one minute', 'Switch it back on']), prompt: 'Turn the three steps under the heading into a numbered list.',
      steps: ['Click the first step.', 'On the Home tab, choose Numbering.', 'Do the same for the other two steps.'] },
    { title: 'Check spelling', skill: 'word.12', from: MS, href: OFFICE + 'try-it-yourself-check-text-spelling-and-grammar', env: 'word',
      setup: word(['We will recieve the new computers on Monday.', 'They are definately faster than teh old ones.']), prompt: 'This notice has spelling mistakes. Correct all of them.',
      steps: ['Open the Review tab.', 'Choose Spelling & Grammar.', 'Read each line to check that it is now right.'] },
    { title: 'Insert a table', skill: 'word.9', from: MS, href: OFFICE + 'try-it-yourself-add-tables-in-word', env: 'word',
      setup: word(['Lab Duty Rota']), prompt: 'Add a table under the heading for the duty rota.',
      steps: ['Click the heading.', 'Open the Insert tab.', 'Choose Table.'] },
    { title: 'Add a shape and WordArt', skill: 'word.10', from: MS, href: OFFICE + 'try-it-yourself-add-shapes-in-word', env: 'word',
      setup: word(['Open Day Poster']), prompt: 'Decorate this poster with a shape and some WordArt.',
      steps: ['Open the Insert tab.', 'Choose Shapes.', 'Choose WordArt.'] },
    { title: 'Add page numbers', skill: 'word.11', from: MS, href: OFFICE + 'engaging-learners-4', env: 'word',
      setup: word(['Trade Project Report', 'Chapter one: introduction']), prompt: 'Add page numbers and a header to this report.',
      steps: ['Open the Insert tab.', 'Choose Page Number.', 'Choose Header.'] },

    { title: 'Search the web and save a page', skill: 'net.6', from: MS, href: 'resources/ms-internet.html#module-search-the-web', env: 'browser',
      setup: { pages: [{ url: 'weather-service.example/nakuru', title: 'Nakuru rainfall this month', text: 'Heavy rain is expected in the second week.', words: 'nakuru rainfall weather' }] },
      prompt: 'Search for the rainfall in Nakuru this month, open the page about it and bookmark it.',
      steps: ['Click the address bar.', 'Type nakuru rainfall and press Enter.', 'Open the result about rainfall.', 'Choose the star in the address bar.'] },

    { title: 'Reply to an email', skill: 'email.5', from: MS, href: 'resources/ms-communicate.html#module-communicate-using-email', env: 'mail',
      setup: { account: ME, files: { '/Documents': null, '/Downloads': null }, messages: [{ id: 1, folder: 'Inbox', date: '19 Oct 08:14', from: 'trainer@rvnp.ac.ke', fromName: 'Your Trainer', to: [ME], cc: [], attachments: [], subject: 'Can you attend on Saturday?', body: 'There is a make-up practical on Saturday at 9. Can you attend?' }] },
      prompt: 'Reply to your trainer to say whether you can attend on Saturday.',
      steps: ['Click the message to open it.', 'Choose Reply.', 'Type a short answer.', 'Choose Send.'] },
    { title: 'Review a document with Track Changes', skill: 'clouddocs.6', from: MS, href: 'resources/ms-collaborate.html#reinforcing-learning-1', env: 'word',
      setup: word(['Minutes of the ICT Club', 'The meeting started at 4:00 p.m.']), prompt: 'Turn on Track Changes, correct the starting time to 4:30 p.m., and leave a comment.',
      steps: ['Open the Review tab.', 'Choose Track Changes.', 'Change 4:00 to 4:30 in the second line.', 'Choose New Comment.'] },

    { title: 'Report a phishing email', skill: 'cyberlaw.8', from: 'Digital Citizenship Toolkit', href: 'resources/dct-citizenship.html#phishing', env: 'mail',
      setup: { account: ME, files: { '/Documents': null, '/Downloads': null }, messages: [
        { id: 1, folder: 'Inbox', date: '19 Oct 08:14', from: 'security@bank-alerts.example', fromName: 'Your Bank', to: [ME], cc: [], attachments: [], subject: 'Account locked', body: 'Dear customer, send your PIN now to unlock your account.' },
        { id: 2, folder: 'Inbox', date: '19 Oct 09:02', from: 'library@rvnp.ac.ke', fromName: 'Library', to: [ME], cc: [], attachments: [], subject: 'New opening hours', body: 'The library now opens at 7 a.m.' }] },
      prompt: 'One of these messages is trying to steal your details. Report it as junk and leave the other one alone.',
      steps: ['Open each message and read who sent it.', 'Look for one that rushes you or asks for a PIN or password.', 'With that message open, choose Report junk.'] },

    { title: 'Write an invoice', skill: 'onlinejobs.8', env: 'excel',
      setup: { fileName: 'Book1', cells: { A1: 'Work done', B1: 'Hours', C1: 'Rate', D1: 'Amount', A2: 'Transcription', B2: '6', C2: '300', A3: 'Checking', B3: '2', C3: '250', A4: 'Total' } },
      prompt: 'Finish this invoice. Use formulas for the two amounts and for the total.',
      steps: ['Click D2, type =B2*C2 and press Enter.', 'Click D3, type =B3*C3 and press Enter.', 'Click D4 and choose AutoSum, or type =D2+D3.'] },
    { title: 'Lay out a CV', skill: 'jobentry.4', env: 'word',
      setup: word(['Your Name', 'Education', 'Diploma in ICT', 'Skills', 'Word processing', 'Spreadsheets']), prompt: 'Lay out this CV: give the name the Title style, both headings the Heading 2 style, and put the two skills in a bulleted list.',
      steps: ['Click the name and choose the Title style.', 'Click Education and choose Heading 2. Do the same for Skills.', 'Click each skill and choose Bullets.'] },
    { title: 'Apply for a job by email', skill: 'career.6', env: 'mail',
      setup: { account: ME, files: { '/Documents': null, '/Downloads': null, '/Documents/cv.pdf': 'CV', '/Documents/timetable.pdf': 'timetable' }, messages: [] },
      prompt: 'Send your CV to jobs@lakeside.example with the subject Application for Office Assistant and a short message.',
      steps: ['Choose New mail.', 'Fill in To and Subject.', 'Write a short, polite message.', 'Choose the paper clip and pick cv.pdf.', 'Choose Send.'] },
    { title: 'Work out a mobile money balance', skill: 'payments.4', env: 'excel',
      setup: { fileName: 'Book1', cells: { A1: 'Entry', B1: 'In', C1: 'Out', A2: 'Received', B2: '2500', A3: 'Bought airtime', C3: '200', A4: 'Paid a bill', C4: '900', A5: 'Balance' } },
      prompt: 'In B5, use a formula to work out the balance: money in, less money out.',
      steps: ['Click B5.', 'Type =SUM(B2:B4)-SUM(C2:C4)', 'Press Enter.'] }
  ]; };

})(window.DIGILIT);
