/* DigiLit trainer app: simulations and questions written for CATs. Trainees do
   not meet these in the ordinary modules; they reach a class only when a trainer
   puts them in a module.

   A simulation here is data, in the same form as one a trainer makes by hand, so
   it can be reworded, re-marked or rebuilt in the editor: see js/simkit.js for
   setup and rules. skill is the id of an official standard, which also decides
   the learning outcome. Everything the trainee needs is in the prompt, because
   notes are left out of CATs.

   Every simulation must score 0 untouched and full marks when done properly. */
(function (D) {
  'use strict';

  /* rules: r = earns marks, must = worth nothing but breaking it scores 0 */
  function r(k, op, v, label, marks) { return { k: k, op: op, v: v, label: label, marks: marks || 1 }; }
  function must(k, op, v, label) { return { k: k, op: op, v: v, label: label, must: true }; }
  function name(p) { return p.slice(p.lastIndexOf('/') + 1); }
  function there(p, marks, label) { return r('path:' + p, 'is', 'file', label || name(p) + ' is in ' + p.split('/').slice(1, -1).join(' › '), marks); }
  function folder(p, marks) { return r('path:' + p, 'is', 'dir', 'There is a folder called ' + name(p) + ' in ' + p.split('/').slice(1, -1).join(' › '), marks); }
  function gone(p, marks) { return r('path:' + p, 'gone', null, name(p) + ' is no longer in ' + p.split('/').slice(1, -1).join(' › '), marks); }
  function keep(p) { return must('path:' + p, 'is', 'file', name(p) + ' is still in ' + p.split('/').slice(1, -1).join(' › ')); }
  function says(ref, v, label, marks) { return r('cell:' + ref, 'is', v, label || ref + ' shows ' + v, marks); }
  function works(ref, fn, marks) { return r('fx:' + ref, fn ? 'is' : 'some', fn || null, ref + (fn ? ' uses ' + fn : ' is worked out with a formula'), marks); }
  function sent(v, label, marks) { return r('sent', 'sent', v, label, marks); }
  function moved(id, to, label, marks) { return r('msg:' + id, 'is', to, label, marks); }
  function stays(id, label) { return must('msg:' + id, 'is', 'Inbox', label); }

  /* starting points */
  function files(extra) { return Object.assign({ '/Desktop': null, '/Documents': null, '/Downloads': null, '/Music': null, '/Pictures': null, '/Videos': null }, extra); }
  function os(extra, more) { return Object.assign({ flavour: 'win11', fs: files(extra) }, more); }
  function word(lines, more) { return { fileName: (more && more.fileName) || 'Document1', doc: D.officeBlank.doc(Object.assign({ paragraphs: lines }, more)) }; }
  function ppt(slides, more) { return { fileName: 'Presentation1', deck: D.officeBlank.deck(Object.assign({ slides: slides }, more)) }; }
  function excel(rows, more) {
    var cells = {};
    rows.forEach(function (row, i) { row.forEach(function (v, c) { if (v !== '' && v !== null) cells['ABCDEFGHIJ'.charAt(c) + (i + 1)] = String(v); }); });
    return Object.assign({ fileName: 'Book1', cells: cells }, more);
  }
  var ME = 'trainee@rvnp.ac.ke';
  function mail(messages, docs) {
    var f = { '/Documents': null, '/Downloads': null };
    (docs || []).forEach(function (n) { f['/Documents/' + n] = 'Sample file'; });
    return { account: ME, files: f, messages: messages.map(function (m, i) {
      return Object.assign({ id: i + 1, folder: 'Inbox', read: false, date: '19 Oct 0' + (8 + i % 2) + ':1' + i, to: [ME], cc: [], attachments: [] }, m);
    }) };
  }
  function msg(fromName, from, subject, body, more) { return Object.assign({ fromName: fromName, from: from, subject: subject, body: body }, more); }
  function web(pages, more) { return Object.assign({ pages: pages }, more); }
  function page(url, title, text, more) { return Object.assign({ url: url, title: title, text: text }, more); }

  function sims() { return [

  /* ===================== LO1 · Operate computer devices ===================== */

  { skill: 'win11.5', env: 'os',
    prompt: 'In Documents, create a folder called Term 3. Inside it, create two folders called Notes and Practicals.',
    setup: os({}),
    rules: [folder('/Documents/Term 3', 1), folder('/Documents/Term 3/Notes', 1), folder('/Documents/Term 3/Practicals', 1)] },

  { skill: 'win11.6', env: 'os',
    prompt: 'The Downloads folder is untidy. Move both pictures (logo.png and campus.jpg) to Pictures, and leave handbook.pdf where it is.',
    setup: os({ '/Downloads/logo.png': 'picture', '/Downloads/campus.jpg': 'picture', '/Downloads/handbook.pdf': 'document' }),
    rules: [there('/Pictures/logo.png'), there('/Pictures/campus.jpg'), r('path:/Downloads/logo.png', 'gone', null, 'logo.png was moved, not copied'),
      r('path:/Downloads/campus.jpg', 'gone', null, 'campus.jpg was moved, not copied'), keep('/Downloads/handbook.pdf')] },

  { skill: 'win11.8', env: 'os',
    prompt: 'cat-marks.xlsx was deleted by mistake and is needed again. Restore it. Leave old-memo.docx in the Recycle Bin.',
    setup: os({ '/Documents/cat-marks.xlsx': 'marks', '/Documents/old-memo.docx': 'memo' }, { trash: ['/Documents/cat-marks.xlsx', '/Documents/old-memo.docx'] }),
    rules: [there('/Documents/cat-marks.xlsx', 3, 'cat-marks.xlsx is back in Documents'), must('path:/Documents/old-memo.docx', 'gone', null, 'old-memo.docx was not restored')] },

  { skill: 'win11.9', env: 'os',
    prompt: 'You are about to work through the evening. Turn on Night light, turn Bluetooth off, and set the brightness to 40% or less.',
    setup: os({}, { settings: { nightlight: false, bluetooth: true, brightness: 80 } }),
    rules: [r('set:nightlight', 'is', true, 'Night light is on'), r('set:bluetooth', 'is', false, 'Bluetooth is off'), r('set:brightness', 'max', 40, 'Brightness is 40% or less')] },

  /* ===================== LO2 · Office suite ===================== */

  { skill: 'word.7', env: 'word',
    prompt: 'Format this notice: give the first line the Title style, turn the three things to bring into a bulleted list, and make the last line bold.',
    setup: word(['Practical Exam Notice', 'Every trainee must bring:', 'Admission card', 'National ID', 'Blue or black pen', 'Doors close at 8:00 a.m.']),
    rules: [r('p1:style', 'is', 'Title', 'The first line has the Title style'), r('p3:list', 'is', 'bullet', '“Admission card” is a bullet'), r('p4:list', 'is', 'bullet', '“National ID” is a bullet'),
      r('p5:list', 'is', 'bullet', '“Blue or black pen” is a bullet'), r('p6:bold', 'is', true, 'The last line is bold')] },

  { skill: 'word.13', env: 'word',
    prompt: 'This wide report needs a page to match. Set the page to Landscape with Narrow margins, add page numbers, then save it with the name Field Report.',
    setup: word(['Field Attachment Report', 'The table on the next page lists every site that was visited, with dates and supervisors.']),
    rules: [r('doc:orientation', 'is', 'landscape', 'The page is landscape'), r('doc:margins', 'is', 'narrow', 'The margins are narrow'), r('doc:pageNumbers', 'is', true, 'There are page numbers'),
      r('fileName', 'is', 'Field Report', 'The file is called Field Report')] },

  { skill: 'excel.4', env: 'excel',
    prompt: 'This is a stationery order. In D2 to D4, use formulas to multiply each quantity by its price. In D5, use a formula to add up the order.',
    setup: excel([['Item', 'Quantity', 'Price', 'Cost'], ['Exercise books', 40, 65], ['Pens', 100, 20], ['Files', 25, 90], ['Total']]),
    rules: [says('D2', 2600), says('D3', 2000), says('D4', 2250), r('fx:D2', 'some', null, 'D2 is worked out with a formula'), says('D5', 6850, 'D5 shows the right total, 6850'), works('D5')] },

  { skill: 'excel.6', env: 'excel',
    prompt: 'In C2 to C5, use IF to show Pass for a score of 50 or more and Fail for anything lower.',
    setup: excel([['Trainee', 'Score', 'Result'], ['Achieng', 71], ['Barasa', 44], ['Chebet', 50], ['Dida', 38]]),
    rules: [works('C2', 'IF'), says('C2', 'Pass'), says('C3', 'Fail'), says('C4', 'Pass', 'C4 shows Pass: 50 is enough'), says('C5', 'Fail')] },

  { skill: 'ppt.1', env: 'ppt',
    prompt: 'Start a presentation on waste in the workshop. Title the first slide Waste in the Workshop, add a second slide titled What We Can Do, and choose the Ion theme.',
    setup: ppt([{ layout: 'Title Slide' }]),
    rules: [r('s1:title', 'is', 'Waste in the Workshop', 'The first slide has its title'), r('slides', 'min', 2, 'There is a second slide'), r('s2:title', 'is', 'What We Can Do', 'The second slide has its title'),
      r('deck:theme', 'is', 'ion', 'The theme is Ion')] },

  { skill: 'ppt.8', env: 'ppt',
    prompt: 'Finish this presentation: give the first slide the Fade transition, delete the slide called Old draft, and add slide numbers.',
    setup: ppt([{ layout: 'Title Slide', title: 'Fire Safety' }, { title: 'Old draft', body: ['Remove this slide'] }, { title: 'If you see a fire', body: ['Raise the alarm', 'Leave by the nearest exit'] }]),
    rules: [r('s1:transition', 'is', 'Fade', 'The first slide has the Fade transition'), r('s2:title', 'is', 'If you see a fire', 'The slide called Old draft is gone'),
      r('deck:slideNumbers', 'is', true, 'There are slide numbers'), must('s1:title', 'is', 'Fire Safety', 'The first slide is still there')] },

  /* ===================== LO3 · Manage data and information ===================== */

  { skill: 'datainfo.6', env: 'os',
    prompt: 'Back up the whole Assessment records folder. Put a copy of it inside the Backup drive folder on the Desktop, and leave the original in Documents.',
    setup: os({ '/Desktop/Backup drive': null, '/Documents/Assessment records': null, '/Documents/Assessment records/cat-1.xlsx': 'marks', '/Documents/Assessment records/cat-2.xlsx': 'marks' }),
    rules: [r('path:/Desktop/Backup drive/Assessment records', 'is', 'dir', 'The backup holds the Assessment records folder', 2),
      r('path:/Desktop/Backup drive/Assessment records/cat-2.xlsx', 'is', 'file', 'The files were backed up with it', 2), keep('/Documents/Assessment records/cat-1.xlsx')] },

  { skill: 'datainfo.1', env: 'excel',
    prompt: 'These marks are only data. Turn them into information: in B8 work out the average mark, in B9 the highest and in B10 the lowest. Use a function for each.',
    setup: excel([['Trainee', 'Mark'], ['Achieng', 62], ['Barasa', 48], ['Chebet', 75], ['Dida', 55], ['Esinoni', 80], [], ['Average'], ['Highest'], ['Lowest']]),
    rules: [says('B8', 64, 'The average is right, 64'), works('B8', 'AVERAGE'), says('B9', 80, 'The highest mark is right, 80'), works('B9', 'MAX'), says('B10', 48, 'The lowest mark is right, 48'), works('B10', 'MIN')] },

  { skill: 'datainfo.2', env: 'excel',
    prompt: 'The canteen wants to know which day is busiest. Use a formula in B7 to total the meals sold, then insert a chart that shows the five days.',
    setup: excel([['Day', 'Meals sold'], ['Monday', 210], ['Tuesday', 185], ['Wednesday', 240], ['Thursday', 195], ['Friday', 160], ['Total']]),
    rules: [says('B7', 990, 'The total is right, 990'), works('B7'), r('charts', 'min', 1, 'There is a chart', 2)] },

  { skill: 'net.10', env: 'browser',
    prompt: 'The library website is at library.example. Go there, open the past papers page and download the past paper for Digital Literacy.',
    setup: web([page('library.example', 'Polytechnic Library', 'Open Monday to Saturday, 8 a.m. to 9 p.m.\nPast papers are at library.example/past-papers'),
      page('library.example/past-papers', 'Past papers', 'Digital Literacy, last series. For private study only.', { file: 'digital-literacy-past-paper.pdf' })]),
    rules: [r('visited', 'has', 'library.example/past-papers', 'Opened the past papers page', 1), r('path:/Downloads/digital-literacy-past-paper.pdf', 'is', 'file', 'The past paper is in Downloads', 2)] },

  { skill: 'net.6', env: 'browser',
    prompt: 'Search the web for county bursary. Open the county’s own bursary page, not the sponsored result, and bookmark it.',
    setup: web([page('fast-bursary.example', 'County Bursary — Apply in 2 Minutes', 'Pay a small processing fee and we apply for you.', { ad: true, unsafe: true, words: 'county bursary form' }),
      page('county.example/bursary', 'Bursary Fund — County Government', 'Application forms are free. Collect one from your ward office or apply here before 30 November.', { words: 'county bursary form apply' })]),
    rules: [r('search', 'searched', 'bursary', 'Searched for the bursary'), r('visited', 'has', 'county.example/bursary', 'Opened the county’s own page'), r('bookmarks', 'has', 'county.example/bursary', 'Bookmarked the county’s own page'),
      must('visited', 'hasnt', 'fast-bursary.example', 'Never opened the sponsored result')] },

  { skill: 'net.5', env: 'browser',
    prompt: 'You are comparing two shops. Open shop-a.example in one tab and shop-b.example in another, and leave both tabs open.',
    setup: web([page('shop-a.example', 'Shop A — Laptops', 'Refurbished laptop, 8 GB memory: KSh 24,000. Six-month warranty.'), page('shop-b.example', 'Shop B — Laptops', 'Refurbished laptop, 8 GB memory: KSh 22,500. No warranty.')]),
    rules: [r('visited', 'has', 'shop-a.example', 'Opened Shop A'), r('visited', 'has', 'shop-b.example', 'Opened Shop B'), r('tabs', 'min', 2, 'Two tabs are open')] },

  { skill: 'infolit.3', env: 'browser',
    prompt: 'A post says that charging your phone overnight makes it explode. Search for phone charging, read what two different websites say, and bookmark the one that explains its evidence.',
    setup: web([page('viral-posts.example', 'Phone charging KILLS! Share before it is deleted', 'My cousin’s friend saw it happen. Forward this to ten people.', { words: 'phone charging overnight explode' }),
      page('tech-standards.example/charging', 'Phone charging overnight: what the tests show', 'Written by the safety test team and updated this year. Modern phones stop charging when full. We tested 40 models for 30 nights; the full results are linked below. Use the charger made for your phone.', { words: 'phone charging overnight safe explode' })]),
    rules: [r('visited', 'has', 'viral-posts.example', 'Read the first website'), r('visited', 'has', 'tech-standards.example/charging', 'Read the second website'),
      r('bookmarks', 'has', 'tech-standards.example/charging', 'Bookmarked the one that gives evidence', 2), must('bookmarks', 'hasnt', 'viral-posts.example', 'Did not bookmark the one without evidence')] },

  { skill: 'infolit.8', env: 'word',
    prompt: 'The second line was copied from someone else’s book. Show that it is a quotation by making it italic, then name the source on the third line by typing: Source: Mwangi, 2024',
    setup: word(['Why passwords matter', 'A password is the front-door key to everything you keep online.', '']),
    rules: [r('p2:italic', 'is', true, 'The quotation is in italics', 1), r('p3:text', 'contains', 'Source: Mwangi, 2024', 'The source is named', 2), must('p2:text', 'contains', 'front-door key', 'The quotation itself was not changed')] },

  { skill: 'infolit.6', env: 'browser',
    prompt: 'You need this year’s exam fees, 2026. Search for exam fees, find the page for 2026 and download the fees notice from it.',
    setup: web([page('exams.example/fees-2022', 'Exam fees notice', 'Series: 2022. Fees for each paper are in the notice.', { file: 'exam-fees-2022.pdf', words: 'exam fees notice' }),
      page('exams.example/fees-2026', 'Exam fees notice', 'Series: 2026. Fees for each paper are in the notice. This replaces all earlier notices.', { file: 'exam-fees-2026.pdf', words: 'exam fees notice' })]),
    rules: [r('search', 'searched', 'exam', 'Searched for the exam fees'), r('path:/Downloads/exam-fees-2026.pdf', 'is', 'file', 'Downloaded the notice for 2026', 2), must('path:/Downloads/exam-fees-2022.pdf', 'gone', null, 'Did not download the old notice')] },

  /* ===================== LO4 · Online communication ===================== */

  { skill: 'email.5', env: 'mail',
    prompt: 'Your group leader has asked everyone when they can meet. Reply so that the whole group sees your answer, and say which day suits you.',
    setup: mail([msg('Mercy Akinyi', 'm.akinyi@rvnp.ac.ke', 'When can we meet?', 'Hi all,\n\nWe need one hour to finish the slides. Which day suits you: Tuesday or Thursday?\n\nMercy', { to: [ME, 'b.kiptoo@rvnp.ac.ke'], cc: ['j.wafula@rvnp.ac.ke'] })]),
    rules: [sent({ to: ['m.akinyi@rvnp.ac.ke'], body: true }, 'Mercy got an answer'), sent({ to: ['m.akinyi@rvnp.ac.ke'], cc: ['b.kiptoo@rvnp.ac.ke', 'j.wafula@rvnp.ac.ke'], body: true }, 'Everyone in the group got it too', 2)] },

  { skill: 'email.3', env: 'mail',
    prompt: 'Send a notice to your trainer, trainer@rvnp.ac.ke, with a copy (Cc) to hod.ict@rvnp.ac.ke. Add class.list@rvnp.ac.ke so that nobody else can see it was included. The subject is Lab closed on Friday. Write one line telling them the lab is closed.',
    setup: mail([]),
    rules: [sent({ to: ['trainer@rvnp.ac.ke'], body: true }, 'The notice went to the trainer'), sent({ to: ['trainer@rvnp.ac.ke'], cc: ['hod.ict@rvnp.ac.ke'] }, 'The head of department got a copy'),
      sent({ to: ['trainer@rvnp.ac.ke'], bcc: ['class.list@rvnp.ac.ke'] }, 'The class list was added in Bcc', 2), sent({ to: ['trainer@rvnp.ac.ke'], subject: 'Lab closed on Friday' }, 'The subject is right')] },

  { skill: 'email.12', env: 'mail',
    prompt: 'Tidy this inbox. Archive the two messages about your fees, delete the lunch message, and leave the message about the CAT in the inbox.',
    setup: mail([msg('Finance Office', 'finance@rvnp.ac.ke', 'Fees receipt, Term 2', 'Your receipt is attached. Please keep it.'), msg('Brian Kiptoo', 'b.kiptoo@rvnp.ac.ke', 'Lunch?', 'Are you going to the canteen at one?'),
      msg('Your Trainer', 'trainer@rvnp.ac.ke', 'CAT 2 is on Wednesday', 'Bring your admission card. We start at 8.'), msg('Finance Office', 'finance@rvnp.ac.ke', 'Fees balance, Term 3', 'Your balance for Term 3 is KSh 4,500.')]),
    rules: [moved(1, 'Archive', 'The Term 2 receipt is archived'), moved(4, 'Archive', 'The Term 3 balance is archived'), moved(2, 'Trash', 'The lunch message is deleted'), stays(3, 'The CAT message is still in the inbox')] },

  { skill: 'email.8', env: 'mail',
    prompt: 'Your trainer has sent you a marking guide. Save it to your computer, then reply to say you have it.',
    setup: mail([msg('Your Trainer', 'trainer@rvnp.ac.ke', 'Marking guide', 'Please save the attached guide and let me know you have it.', { attachments: [{ name: 'marking-guide.pdf', size: 88 }] })]),
    rules: [there('/Downloads/marking-guide.pdf', 2), sent({ to: ['trainer@rvnp.ac.ke'], body: true, mode: 'reply' }, 'Replied to the trainer', 1)] },

  { skill: 'email.6', env: 'mail',
    prompt: 'A supplier’s message came to you by mistake. It is for the stores office. Forward it to stores@rvnp.ac.ke, then archive it.',
    setup: mail([msg('Rift Office Supplies', 'orders@riftoffice.example', 'Your order of printer paper', 'Ten boxes will be delivered on Monday morning. Who will receive them?')]),
    rules: [sent({ to: ['stores@rvnp.ac.ke'], mode: 'forward' }, 'Forwarded to the stores office', 2), moved(1, 'Archive', 'The message is archived')] },

  { skill: 'distlearn.4', env: 'mail',
    prompt: 'Submit your assignment. Send assignment-2.docx from Documents to trainer@rvnp.ac.ke with the subject ICT Assignment 2. Check you attach the right file.',
    setup: mail([msg('Your Trainer', 'trainer@rvnp.ac.ke', 'Assignment 2 is due today', 'Send it as an attachment by 5 p.m., with the subject ICT Assignment 2.')], ['assignment-1.docx', 'assignment-2.docx', 'shopping-list.docx']),
    rules: [sent({ to: ['trainer@rvnp.ac.ke'], files: ['assignment-2.docx'] }, 'The right file was sent to the trainer', 2), sent({ to: ['trainer@rvnp.ac.ke'], subject: 'ICT Assignment 2' }, 'The subject is right')] },

  { skill: 'distlearn.3', env: 'browser',
    prompt: 'Your class page is at classroom.example. Open it, find the assignment for Unit 4 and download its brief.',
    setup: web([page('classroom.example', 'My class', 'Unit 3 assignment: closed.\nUnit 4 assignment: due Friday. See classroom.example/unit-4'),
      page('classroom.example/unit-3', 'Unit 3 assignment', 'This assignment is closed.', { file: 'unit-3-brief.pdf' }), page('classroom.example/unit-4', 'Unit 4 assignment', 'Due Friday at 5 p.m. Read the brief before you start.', { file: 'unit-4-brief.pdf' })],
      { tabs: ['classroom.example'] }),
    rules: [r('visited', 'has', 'classroom.example/unit-4', 'Opened the Unit 4 assignment'), r('path:/Downloads/unit-4-brief.pdf', 'is', 'file', 'The Unit 4 brief is in Downloads', 2)] },

  { skill: 'clouddocs.6', env: 'word',
    prompt: 'You have been asked to review a colleague’s report. Turn on Track Changes, change “Ksh 4000” in the second line to “KSh 4,500”, and add a comment.',
    setup: word(['Workshop Repairs', 'The new window will cost Ksh 4000.', 'Work starts next week.']),
    rules: [r('doc:trackChanges', 'is', true, 'Track Changes is on'), r('p2:text', 'contains', 'KSh 4,500', 'The amount was corrected'), r('doc:comments', 'min', 1, 'There is a comment')] },

  { skill: 'clouddocs.10', env: 'os',
    prompt: 'Organise this shared folder. In Documents, create a folder called Minutes and move the two minutes files into it. Leave budget.xlsx where it is.',
    setup: os({ '/Documents/minutes-may.docx': 'minutes', '/Documents/minutes-june.docx': 'minutes', '/Documents/budget.xlsx': 'budget' }, { open: [{ app: 'files', data: { path: '/Documents' } }] }),
    rules: [folder('/Documents/Minutes', 1), there('/Documents/Minutes/minutes-may.docx'), there('/Documents/Minutes/minutes-june.docx'), gone('/Documents/minutes-may.docx'), keep('/Documents/budget.xlsx')] },

  /* ===================== LO5 · Cybersecurity ===================== */

  { skill: 'cyberlaw.8', env: 'mail',
    prompt: 'One of these messages is trying to steal your password. Report it as junk. Leave the genuine messages in the inbox.',
    setup: mail([msg('ICT Helpdesk', 'helpdesk@rvnp.ac.ke', 'Lab computers updated tonight', 'The computers in Lab 2 will restart at 9 p.m. You do not need to do anything.'),
      msg('RVNP Mail Team', 'security@rvnp-mail-verify.example', 'Your mailbox will be closed TODAY', 'Dear user,\n\nYour mailbox is full. Reply with your password within 2 hours or lose all your mail.'),
      msg('Library', 'library@rvnp.ac.ke', 'Book due on Friday', 'Computer Networks is due back on Friday.')]),
    rules: [moved(2, 'Spam', 'The false message is in Junk Email', 3), stays(1, 'The helpdesk message is still in the inbox'), stays(3, 'The library message is still in the inbox')] },

  { skill: 'cyberlaw.3', env: 'mail',
    prompt: 'Someone is pretending to be your principal. Warn the helpdesk by forwarding the message to helpdesk@rvnp.ac.ke, then report it as junk. Do not reply to it.',
    setup: mail([msg('The Principal', 'principal.office@freemail.example', 'Urgent favour, keep this between us', 'I am in a meeting and cannot talk. Buy airtime worth KSh 5,000 and send me the numbers. I will pay you back today.')]),
    rules: [sent({ to: ['helpdesk@rvnp.ac.ke'], mode: 'forward' }, 'Forwarded it to the helpdesk', 2), moved(1, 'Spam', 'The message is in Junk Email', 2)] },

  { skill: 'cyberlaw.2', env: 'os',
    prompt: 'Your antivirus has found two harmful programs: free-airtime.exe in Downloads, and game-crack.exe, which is already in the Recycle Bin. Delete the first one, then empty the Recycle Bin so that neither can be restored. Do not delete anything else.',
    setup: os({ '/Downloads/free-airtime.exe': 'program', '/Downloads/game-crack.exe': 'program', '/Downloads/class-notes.pdf': 'notes' }, { trash: ['/Downloads/game-crack.exe'], open: [{ app: 'files', data: { path: '/Downloads' } }] }),
    rules: [gone('/Downloads/free-airtime.exe', 1), r('bin', 'hasnt', 'game-crack.exe', 'The Recycle Bin was emptied', 2), keep('/Downloads/class-notes.pdf')] },

  { skill: 'cyberlaw.12', env: 'os',
    prompt: 'A file of trainees’ ID numbers has been left on the Desktop of a shared computer. Move id-numbers.xlsx into the Restricted folder in Documents, so that no copy is left on the Desktop.',
    setup: os({ '/Desktop/id-numbers.xlsx': 'personal data', '/Documents/Restricted': null, '/Documents/Public notices': null }),
    rules: [there('/Documents/Restricted/id-numbers.xlsx', 2), gone('/Desktop/id-numbers.xlsx', 2)] },

  { skill: 'cybersafe.7', env: 'os',
    prompt: 'This computer is using an open café network that anyone can join. Disconnect from it and connect to RVNP-Trainees. The key is Trainee2026.',
    setup: os({}, { settings: { wifi: 'Cafeteria-Free-WiFi' } }),
    rules: [r('set:wifi', 'is', 'RVNP-Trainees', 'The computer is on RVNP-Trainees', 3)] },

  { skill: 'cybersafe.8', env: 'os',
    prompt: 'Trainees’ marks are open on your screen and you have been called to the office. Close the File Explorer window, then lock the computer. Do not shut it down.',
    setup: os({ '/Documents/Marks': null, '/Documents/Marks/end-term.xlsx': 'marks' }, { open: [{ app: 'files', data: { path: '/Documents/Marks' } }] }),
    rules: [r('win:files', 'is', 'closed', 'The window with the marks is closed'), r('power', 'is', 'lock', 'The computer is locked', 2)] },

  { skill: 'cybersafe.6', env: 'os',
    prompt: 'Protect your project from ransomware by keeping a second copy. Copy project.docx from Documents to the USB backup folder on the Desktop, then rename the copy project-backup.docx.',
    setup: os({ '/Documents/project.docx': 'project', '/Desktop/USB backup': null }),
    rules: [r('path:/Desktop/USB backup/project-backup.docx', 'is', 'file', 'The copy is in USB backup and has the new name', 3), keep('/Documents/project.docx')] },

  { skill: 'footprint.5', env: 'browser',
    prompt: 'You used this shared computer to compare prices, and the websites are following what you looked at. Clear the browsing data, but keep the bookmark for the polytechnic website.',
    setup: web([page('shop-a.example', 'Shop A — Laptops', 'Because you viewed: laptop bags, chargers, mice.')], { tabs: ['shop-a.example'], bookmarks: ['rvnp.ac.ke'] }),
    rules: [r('cleared', 'is', true, 'The browsing data is cleared', 3), must('bookmarks', 'has', 'rvnp.ac.ke', 'The polytechnic bookmark is still there')] },

  { skill: 'footprint.7', env: 'mail',
    prompt: 'A website has published your phone number without asking you. Write to privacy@oldnotices.example with the subject Request to remove my data, and ask them to delete it.',
    setup: mail([]),
    rules: [sent({ to: ['privacy@oldnotices.example'], body: true }, 'Wrote to the website', 2), sent({ to: ['privacy@oldnotices.example'], subject: 'Request to remove my data' }, 'The subject is right')] },

  { skill: 'cybersafe.3', env: 'browser',
    prompt: 'You want to log in to the student portal. Search for student portal, compare the addresses in the results, and open only the one that belongs to the polytechnic.',
    setup: web([page('rvnp-student-login.example', 'Student Portal Login', 'Enter your admission number, password and M-PESA PIN.', { ad: true, unsafe: true, words: 'student portal rvnp login' }),
      page('rvnp.ac.ke/portal', 'Student Portal', 'Log in with your admission number.', { words: 'student portal rvnp login' })]),
    rules: [r('search', 'searched', 'portal', 'Searched for the portal'), r('visited', 'has', 'rvnp.ac.ke/portal', 'Opened the polytechnic’s own portal', 2), must('visited', 'hasnt', 'rvnp-student-login.example', 'Never opened the false one')] },

  /* ===================== LO6 · Online jobs ===================== */

  { skill: 'onlinejobs.7', env: 'excel',
    prompt: 'A client is paying you to type in three receipts exactly as written. Fill in rows 2 to 4: Mama Njeri Foods, 1450; Kamau Hardware, 3200; Baraka Chemist, 875.',
    setup: excel([['Shop', 'Amount']]),
    rules: [says('A2', 'Mama Njeri Foods', 'A2 is right'), says('B2', 1450, 'B2 is right'), says('A3', 'Kamau Hardware', 'A3 is right'), says('B3', 3200, 'B3 is right'), says('A4', 'Baraka Chemist', 'A4 is right'), says('B4', 875, 'B4 is right')] },

  { skill: 'onlinejobs.7', env: 'os',
    prompt: 'This is an image-sorting job. In Pictures, move every picture of a car into the Cars folder and every picture of a road sign into the Signs folder. The file names tell you what each one shows.',
    setup: os({ '/Pictures/Cars': null, '/Pictures/Signs': null, '/Pictures/red-car.jpg': 'picture', '/Pictures/stop-sign.jpg': 'picture', '/Pictures/white-car.jpg': 'picture', '/Pictures/zebra-crossing-sign.jpg': 'picture' },
      { open: [{ app: 'files', data: { path: '/Pictures' } }] }),
    rules: [there('/Pictures/Cars/red-car.jpg'), there('/Pictures/Cars/white-car.jpg'), there('/Pictures/Signs/stop-sign.jpg'), there('/Pictures/Signs/zebra-crossing-sign.jpg')] },

  { skill: 'onlinejobs.7', env: 'word',
    prompt: 'A client wants this transcript cleaned up. Give the first line the Heading 1 style, correct the spelling, and save the document with the name Interview Final.',
    setup: word(['Interview with a shop owner', 'I recieve most of my stock on Monday.', 'It is definately cheaper to buy in bulk.', 'I told teh supplier to come early.']),
    rules: [r('p1:style', 'is', 'Heading 1', 'The first line has the Heading 1 style'), r('p2:text', 'contains', 'I receive most', '“receive” is spelt correctly'), r('p3:text', 'contains', 'definitely', '“definitely” is spelt correctly'),
      r('p4:text', 'contains', 'told the supplier', '“the” is spelt correctly'), r('fileName', 'is', 'Interview Final', 'The file is called Interview Final')] },

  { skill: 'onlinejobs.7', env: 'mail',
    prompt: 'Your client is waiting for finished work. Reply to the client’s message and attach survey-final.xlsx, not the draft.',
    setup: mail([msg('Grace Naliaka', 'grace@surveyworks.example', 'Is the survey data ready?', 'Hello,\n\nPlease send the finished survey sheet today so I can release your payment.\n\nGrace')], ['survey-draft.xlsx', 'survey-final.xlsx']),
    rules: [sent({ to: ['grace@surveyworks.example'], body: true }, 'Replied to the client'), sent({ to: ['grace@surveyworks.example'], files: ['survey-final.xlsx'] }, 'The finished file was attached', 2)] },

  { skill: 'onlinejobs.5', env: 'browser',
    prompt: 'Search for data entry jobs. One result asks you to pay before you can work; stay away from it. Open the genuine job and bookmark it so you can apply later.',
    setup: web([page('quick-cash-jobs.example', 'Data entry jobs — earn KSh 5,000 a day', 'Pay a KSh 500 registration fee to unlock your first task.', { ad: true, unsafe: true, words: 'data entry jobs online work' }),
      page('remote-work.example/data-entry', 'Data entry assistant, part time', 'Pay: KSh 250 an hour, every two weeks. Needed: accurate typing and basic spreadsheets. To apply, send a short proposal. We never charge applicants.', { words: 'data entry jobs online work' })]),
    rules: [r('search', 'searched', 'data entry', 'Searched for data entry jobs'), r('visited', 'has', 'remote-work.example/data-entry', 'Opened the genuine job'), r('bookmarks', 'has', 'remote-work.example/data-entry', 'Bookmarked the genuine job'),
      must('visited', 'hasnt', 'quick-cash-jobs.example', 'Stayed away from the one that charges')] },

  { skill: 'onlinejobs.5', env: 'mail',
    prompt: 'Bid for this job. Send a new message to jobs@remote-work.example with the subject Proposal: Data Entry Assistant. Say in a line or two why you suit it, and attach typing-sample.pdf.',
    setup: mail([], ['typing-sample.pdf', 'timetable.pdf']),
    rules: [sent({ to: ['jobs@remote-work.example'], body: true }, 'Sent a written proposal'), sent({ to: ['jobs@remote-work.example'], subject: 'Proposal: Data Entry Assistant' }, 'The subject is right'), sent({ to: ['jobs@remote-work.example'], files: ['typing-sample.pdf'] }, 'The typing sample was attached')] },

  { skill: 'onlinejobs.8', env: 'excel',
    prompt: 'Finish this invoice for your client. In D2 and D3, use a formula to multiply hours by rate. In D4, use a formula for the total to be paid.',
    setup: excel([['Work done', 'Hours', 'Rate (KSh)', 'Amount'], ['Data entry', 12, 250], ['Checking', 3, 300], ['Total']]),
    rules: [says('D2', 3000), says('D3', 900), works('D2'), says('D4', 3900, 'The total is right, 3900'), works('D4')] },

  { skill: 'onlinejobs.8', env: 'excel',
    prompt: 'Keep track of what you are owed. In B7, use a formula to total what you earned. In C7, total what has been paid. In D7, use a formula to show what you are still owed.',
    setup: excel([['Month', 'Earned', 'Paid', 'Still owed'], ['May', 8200, 8200], ['June', 7600, 7600], ['July', 9400, 5000], ['August', 6100, 0], [], ['Total']]),
    rules: [says('B7', 31300), works('B7'), says('C7', 20800), works('C7'), says('D7', 10500), works('D7')] },

  { skill: 'onlinejobs.4', env: 'word',
    prompt: 'Prepare your profile for a freelancing website. Give your name the Title style, make the line under it italic, and turn the three skills into a bulleted list.',
    setup: word(['Jane Wafula', 'Accurate data entry and transcription in English and Kiswahili', 'What I can do for you:', 'Data entry, 45 words a minute', 'Transcription', 'Spreadsheets']),
    rules: [r('p1:style', 'is', 'Title', 'The name has the Title style'), r('p2:italic', 'is', true, 'The line under it is italic'), r('p4:list', 'is', 'bullet', 'The first skill is a bullet'), r('p5:list', 'is', 'bullet', 'The second skill is a bullet'), r('p6:list', 'is', 'bullet', 'The third skill is a bullet')] },

  { skill: 'onlinejobs.6', env: 'mail',
    prompt: 'One of these messages wants to take over your freelancing account. Report it as junk. Then reply to the real client.',
    setup: mail([msg('Account Team', 'verify@remote-w0rk.example', 'Your earnings are on hold', 'Send us your password and the code we just texted you, or your account will be closed.'),
      msg('Grace Naliaka', 'grace@surveyworks.example', 'More work next week?', 'Your last job was excellent. Are you free for ten hours next week?')]),
    rules: [moved(1, 'Spam', 'The false message is in Junk Email', 2), sent({ to: ['grace@surveyworks.example'], body: true }, 'Replied to the client', 2)] },

  /* ===================== LO7 · Job entry ===================== */

  { skill: 'jobentry.4', env: 'word',
    prompt: 'Make this CV easy to read. Give the name the Title style, give Education and Experience the Heading 2 style, and put the two jobs in a bulleted list.',
    setup: word(['Peter Lokwang', 'Education', 'Diploma in ICT, Rift Valley National Polytechnic, 2026', 'Experience', 'Cyber café attendant, 2024', 'Industrial attachment, county ICT office, 2025']),
    rules: [r('p1:style', 'is', 'Title', 'The name has the Title style'), r('p2:style', 'is', 'Heading 2', 'Education is a heading'), r('p4:style', 'is', 'Heading 2', 'Experience is a heading'), r('p5:list', 'is', 'bullet', 'The first job is a bullet'), r('p6:list', 'is', 'bullet', 'The second job is a bullet')] },

  { skill: 'jobentry.6', env: 'word',
    prompt: 'Finish this application letter. Make the RE: line bold, type the right sign-off on the empty line for a letter that begins “Dear Ms. Wanjiru”, then save it with the name Application Letter.',
    setup: word(['Dear Ms. Wanjiru,', 'RE: APPLICATION FOR ICT ASSISTANT', 'I am applying for the post advertised on your website. I hold a Diploma in ICT and completed my attachment in June.', '', 'Peter Lokwang']),
    rules: [r('p2:bold', 'is', true, 'The RE: line is bold'), r('p4:text', 'contains', 'Yours sincerely', 'Signed off with “Yours sincerely”', 2), r('fileName', 'is', 'Application Letter', 'The file is called Application Letter')] },

  { skill: 'jobentry.7', env: 'os',
    prompt: 'Put your portfolio together. In Documents, create a folder called Portfolio, then move your diploma, your award and your recommendation letter into it. Leave everything else in Downloads.',
    setup: os({ '/Downloads/diploma.pdf': 'certificate', '/Downloads/best-trainee-award.pdf': 'award', '/Downloads/recommendation-letter.pdf': 'letter', '/Downloads/song.mp3': 'music' }),
    rules: [folder('/Documents/Portfolio', 1), there('/Documents/Portfolio/diploma.pdf'), there('/Documents/Portfolio/best-trainee-award.pdf'), there('/Documents/Portfolio/recommendation-letter.pdf'), keep('/Downloads/song.mp3')] },

  { skill: 'jobentry.8', env: 'ppt',
    prompt: 'You have been asked to introduce yourself at an interview. Type your name as the title of the first slide, add a second slide titled My Strengths, and list your strengths on it.',
    setup: ppt([{ layout: 'Title Slide' }]),
    rules: [r('s1:title', 'some', null, 'The first slide has your name'), r('s2:title', 'is', 'My Strengths', 'The second slide is titled My Strengths', 2), r('s2:body', 'some', null, 'The second slide lists your strengths')] },

  { skill: 'career.1', env: 'browser',
    prompt: 'Search for ICT technician jobs. Open the job in Nakuru, not the one in Mombasa, and download the application form.',
    setup: web([page('jobs.example/ict-technician-mombasa', 'ICT Technician — Mombasa', 'Apply by 30 November. Three years’ experience.', { file: 'form-mombasa.pdf', words: 'ict technician jobs' }),
      page('jobs.example/ict-technician-nakuru', 'ICT Technician — Nakuru', 'Apply by 28 November. Diploma in ICT. New graduates are welcome.', { file: 'form-nakuru.pdf', words: 'ict technician jobs' })]),
    rules: [r('search', 'searched', 'ict', 'Searched for the jobs'), r('visited', 'has', 'jobs.example/ict-technician-nakuru', 'Opened the job in Nakuru'), r('path:/Downloads/form-nakuru.pdf', 'is', 'file', 'Downloaded its form', 2)] },

  { skill: 'career.3', env: 'os',
    prompt: 'An employer will not know what Document1.docx is. In Documents, rename it to Lokwang-CV.docx, then put a copy of it in the To send folder.',
    setup: os({ '/Documents/Document1.docx': 'Curriculum vitae', '/Documents/To send': null }, { open: [{ app: 'files', data: { path: '/Documents' } }] }),
    rules: [there('/Documents/Lokwang-CV.docx', 2, 'The CV has its new name'), there('/Documents/To send/Lokwang-CV.docx', 2)] },

  { skill: 'career.6', env: 'mail',
    prompt: 'Apply for a job by email. Write to hr@bluehills.example with the subject Application for ICT Assistant. Write a short message, and attach both cv.pdf and cover-letter.pdf.',
    setup: mail([], ['cv.pdf', 'cover-letter.pdf', 'fees-receipt.pdf']),
    rules: [sent({ to: ['hr@bluehills.example'], body: true }, 'Wrote a message to the employer'), sent({ to: ['hr@bluehills.example'], subject: 'Application for ICT Assistant' }, 'The subject is right'), sent({ to: ['hr@bluehills.example'], files: ['cv.pdf'] }, 'The CV was attached'), sent({ to: ['hr@bluehills.example'], files: ['cover-letter.pdf'] }, 'The cover letter was attached')] },

  { skill: 'career.7', env: 'excel',
    prompt: 'You are tracking four job applications. Sort the list so the one with the fewest days left comes first, then use COUNTA in B7 to show how many employers are listed.',
    setup: excel([['Days left', 'Employer', 'Post'], [12, 'Blue Hills', 'ICT Assistant'], [3, 'Lake Traders', 'Data Clerk'], [21, 'County Office', 'ICT Intern'], [7, 'Rift Schools', 'Lab Technician']]),
    rules: [says('A2', 3, 'The most urgent application is first'), says('B2', 'Lake Traders', 'Each employer moved with its own row'), says('A5', 21, 'The least urgent application is last'), says('B7', 4, 'B7 shows 4 employers'), works('B7', 'COUNTA')] },

  { skill: 'career.8', env: 'mail',
    prompt: 'You have two job offers in your inbox. Report the false one as junk. Reply to the genuine one to confirm that you will come to the interview.',
    setup: mail([msg('Global Hiring', 'hr.desk@freemail.example', 'CONGRATULATIONS you are hired', 'You got the job! No interview is needed. Send KSh 2,000 for your uniform and medical today.'),
      msg('Blue Hills HR', 'hr@bluehills.example', 'Interview for ICT Assistant', 'Dear applicant,\n\nPlease come for an interview on Tuesday at 10 a.m. at our Nakuru office. Confirm that you will attend.')]),
    rules: [moved(1, 'Spam', 'The false offer is in Junk Email', 2), sent({ to: ['hr@bluehills.example'], body: true }, 'Confirmed the interview', 2)] },

  { skill: 'career.9', env: 'os',
    prompt: 'Your online interview starts in five minutes. Connect to RVNP-Staff (the key is Polytechnic2026), turn the volume up to at least 60%, and close Notepad.',
    setup: os({}, { settings: { volume: 10, wifi: null }, open: [{ app: 'editor', data: {} }] }),
    rules: [r('set:wifi', 'is', 'RVNP-Staff', 'The computer is online'), r('set:volume', 'min', 60, 'The volume is at least 60%'), r('win:editor', 'is', 'closed', 'Notepad is closed')] },

  /* ===================== Extra modules ===================== */

  { skill: 'payments.4', env: 'excel',
    prompt: 'This is a week of mobile money. In B7, total the money in. In C7, total the money out. In B8, use a formula to work out the balance left if you started with KSh 1,000.',
    setup: excel([['Day', 'Money in', 'Money out'], ['Monday', 3000, 450], ['Tuesday', 0, 1200], ['Wednesday', 1500, 300], ['Thursday', 0, 850], ['Friday', 2000, 600], ['Total'], ['Balance']]),
    rules: [says('B7', 6500), works('B7'), says('C7', 3400), works('C7'), says('B8', 4100, 'The balance is right, 4100'), works('B8')] },

  { skill: 'payments.6', env: 'mail',
    prompt: 'You paid the wrong till number. Report it to care@pesaline.example with the subject Wrong payment QK7X20M9. In the message, ask them to reverse it. Do not send your PIN.',
    setup: mail([msg('PesaLine', 'alerts@pesaline.example', 'Payment sent', 'QK7X20M9 confirmed. KSh 850 paid to Till 445566 on 19 October at 8:04 a.m.')]),
    rules: [sent({ to: ['care@pesaline.example'], body: true }, 'Reported it to customer care', 2), sent({ to: ['care@pesaline.example'], subject: 'Wrong payment QK7X20M9' }, 'The subject has the transaction code')] },

  { skill: 'payments.7', env: 'browser',
    prompt: 'You want to buy a phone. Read the pages at phone-bargains.example and nakuru-phones.example, then bookmark the seller that is safer to pay.',
    setup: web([page('phone-bargains.example', 'Phone Bargains', 'New phones at a quarter of the price! Pay first to a personal number. No shop, no returns.', { unsafe: true }),
      page('nakuru-phones.example', 'Nakuru Phones', 'Visit our shop on Kenyatta Avenue. Pay to our till when you collect. Returns accepted for 14 days with a receipt.')]),
    rules: [r('visited', 'has', 'phone-bargains.example', 'Read the first seller’s page'), r('visited', 'has', 'nakuru-phones.example', 'Read the second seller’s page'), r('bookmarks', 'has', 'nakuru-phones.example', 'Bookmarked the safer seller', 2), must('bookmarks', 'hasnt', 'phone-bargains.example', 'Did not bookmark the risky seller')] },

  { skill: 'payments.3', env: 'mail',
    prompt: 'You sold a phone case for KSh 600 and are waiting for the money. One of these payment messages is false. Report it as junk and leave the real one in the inbox.',
    setup: mail([msg('PesaLine Payment', 'pesaline@freemail.example', 'You have recieved KSh 6,000', 'You were sent KSh 6,000 by mistake. Return KSh 5,400 now to 0700 000 000 or your line will be blocked.'),
      msg('PesaLine', 'alerts@pesaline.example', 'Payment received', 'RB41ZZ08 confirmed. You have received KSh 600 from JANE W. New balance: KSh 2,140.')]),
    rules: [moved(1, 'Spam', 'The false message is in Junk Email', 3), stays(2, 'The real message is still in the inbox')] },

  { skill: 'telehealth.1', env: 'browser',
    prompt: 'You need to see a doctor online. Go to clinic.example, open the booking page, and download the appointment form.',
    setup: web([page('clinic.example', 'Highlands Clinic', 'Open every day. Emergencies: come straight to the clinic.\nOnline appointments: clinic.example/booking'),
      page('clinic.example/booking', 'Book an online appointment', 'Choose a day, fill in the form and bring your clinic number to the call.', { file: 'appointment-form.pdf' })]),
    rules: [r('visited', 'has', 'clinic.example/booking', 'Opened the booking page'), r('path:/Downloads/appointment-form.pdf', 'is', 'file', 'The form is in Downloads', 2)] },

  { skill: 'telehealth.6', env: 'mail',
    prompt: 'The clinic has asked you to confirm your appointment. Reply to the clinic only, not to everyone, and confirm the time.',
    setup: mail([msg('Highlands Clinic', 'desk@clinic.example', 'Your online appointment', 'Your video appointment is on Thursday at 2 p.m. Please confirm that you can attend.', { to: [ME, 'shared.lab@rvnp.ac.ke'] })]),
    rules: [sent({ to: ['desk@clinic.example'], body: true, mode: 'reply' }, 'Confirmed with the clinic only', 3)] },

  { skill: 'telehealth.2', env: 'os',
    prompt: 'Get this computer ready for a video call with a doctor. Connect to RVNP-Trainees (the key is Trainee2026), turn Bluetooth on for your earphones, and set the volume to at least 50%.',
    setup: os({}, { settings: { wifi: null, bluetooth: false, volume: 0 } }),
    rules: [r('set:wifi', 'is', 'RVNP-Trainees', 'The computer is online'), r('set:bluetooth', 'is', true, 'Bluetooth is on'), r('set:volume', 'min', 50, 'The volume is at least 50%')] },

  { skill: 'telehealth.7', env: 'os',
    prompt: 'Your lab results are on the Desktop of a shared computer. Move lab-results.pdf into the Private folder in Documents, so that no copy is left on the Desktop.',
    setup: os({ '/Desktop/lab-results.pdf': 'health record', '/Documents/Private': null }),
    rules: [there('/Documents/Private/lab-results.pdf', 2), gone('/Desktop/lab-results.pdf', 1)] }

  ]; }

  /* ---------------- questions ---------------- */

  function one(skill, prompt, options, answer) { return { skill: skill, prompt: prompt, task: { type: 'choice', options: options, answer: answer || 0 } }; }
  function many(skill, prompt, right, wrong) { return { skill: skill, prompt: prompt, task: { type: 'multi', options: right.concat(wrong), answer: right.map(function (_, i) { return i; }) } }; }
  function order(skill, prompt, steps) { return { skill: skill, prompt: prompt, task: { type: 'order', steps: steps } }; }
  function match(skill, prompt, pairs) { return { skill: skill, prompt: prompt, task: { type: 'match', pairs: pairs } }; }
  function type(skill, prompt, accept) { return { skill: skill, prompt: prompt, task: { type: 'typein', accept: accept } }; }

  function questions() { return [
    match('onlinejobs.2', 'Match each online job to what the worker does.', [['Transcription', 'Types out what is said in a recording'], ['Data annotation', 'Labels pictures or text so that a computer can learn from them'], ['Virtual assistance', 'Manages someone’s email, diary and bookings'], ['Online tutoring', 'Teaches learners over the internet']]),
    one('onlinejobs.3', 'You have good English but no other skill to sell yet. Which kind of platform suits you best to begin with?', ['One that offers small labelling and transcription tasks', 'One that sells tickets', 'One for renting houses', 'One that lends money']),
    one('onlinejobs.4', 'A job platform asks you to take a short test before you see any tasks. What is the test for?', ['To check that you can follow the instructions and do the work well', 'To decide how much you must pay', 'To find out your bank PIN', 'To slow you down']),
    order('onlinejobs.7', 'Put the steps for doing an online task in order.', ['Read all the instructions', 'Do the first few items', 'Check them against the instructions', 'Finish the rest', 'Submit the work before the deadline']),
    many('onlinejobs.5', 'Which details in an online job advert tell you whether to bid for it?', ['The pay and how it is worked out', 'The skills needed', 'The deadline'], ['The colour of the website', 'How many capital letters it uses']),
    type('onlinejobs.8', 'You worked 14 hours at KSh 300 an hour. How much should your invoice be for? Write the number only.', ['4200', '4,200', 'KSh 4200', 'KSh 4,200', 'Ksh. 4,200']),
    one('onlinejobs.8', 'A platform pays you 50 US dollars. The rate is KSh 129 to the dollar and there are no charges. How much is that?', ['KSh 6,450', 'KSh 645', 'KSh 1,790', 'KSh 5,000']),
    one('onlinejobs.6', 'A friend offers you KSh 1,000 a week to use your verified freelancing account. What should you do?', ['Refuse: it breaks the platform’s rules and your name is on whatever they do', 'Agree, but change the password every week', 'Agree if they are a close friend', 'Agree if they pay first']),
    many('onlinejobs.1', 'You plan to work online from home. What should you arrange first?', ['A reliable internet connection', 'A way to work when the power goes off', 'A quiet place and fixed working hours'], ['A shop with a street window', 'A second passport']),
    one('onlinejobs.7', 'You notice that you have made the same mistake in 40 finished items. The deadline is tomorrow. What is the best thing to do?', ['Correct them, and tell the client if you will be late', 'Submit them and hope that nobody checks', 'Delete the job', 'Submit them, then ask for more pay to correct them']),
    one('onlinejobs.5', 'A client wants to move your chat to a private app and pay you outside the platform. Why is that risky?', ['The platform can no longer protect your payment', 'Private apps cannot send files', 'You would be paid twice', 'It uses more electricity']),
    match('onlinejobs.4', 'Match each part of a freelancing profile to what belongs there.', [['Headline', 'Accurate data entry clerk, 45 words a minute'], ['Portfolio', 'Three samples of finished work'], ['Rate', 'KSh 250 an hour'], ['Availability', 'Weekday evenings and Saturdays']]),

    match('jobentry.6', 'Match each part of an application letter to its purpose.', [['The RE: line', 'Says which job you want'], ['The opening', 'Says where you saw the job'], ['The middle', 'Shows how your skills fit the job'], ['The ending', 'Says you are available for an interview']]),
    one('jobentry.4', 'In what order should jobs be listed on a CV?', ['The most recent first', 'The oldest first', 'Alphabetically by employer', 'The best paid first']),
    one('jobentry.5', 'Which email address looks best on a CV?', ['peter.lokwang@mail.example', 'coolboy254@mail.example', 'partyking@mail.example', 'xx_peter_xx@mail.example']),
    many('jobentry.3', 'What should you check before you send your CV?', ['Spelling and dates', 'That your phone number works', 'That it fits this particular job'], ['That it is at least ten pages long', 'That it lists your friends’ salaries']),
    one('jobentry.8', 'An interviewer asks, “Why did you leave your last job?” Your contract had ended. What do you say?', ['My contract ended, and I am ready for my next role', 'The manager was terrible', 'I would rather not say anything', 'I was the best person there and they were jealous']),
    order('jobentry.8', 'Put the day of an interview in order.', ['Check the time and the place', 'Arrive ten minutes early', 'Greet the panel', 'Answer their questions honestly', 'Thank the panel before you leave']),
    match('jobentry.1', 'Match each person to the kind of work they have chosen.', [['Akoth repairs phones in people’s homes for a fee', 'Service provision'], ['Mutua makes and sells solar lamps', 'Product development'], ['Naserian is paid monthly by the county', 'Salaried employment'], ['Hassan runs his own cyber café', 'Self-employment']]),
    one('career.2', 'An advert says “Applications close on 28 November at 5 p.m.” When is it safest to apply?', ['A few days before', 'At 4:59 p.m. on 28 November', 'On 29 November', 'After phoning to ask for more time']),
    many('career.7', 'What is worth writing down each time you apply for a job?', ['The employer and the post', 'The date you applied', 'The deadline and what happens next'], ['Your email password', 'The names of the other applicants']),
    one('career.5', 'A form accepts only PDF files up to 2 MB. Your CV is a Word document. What do you do?', ['Save or export it as a PDF, then upload that', 'Change the ending of its name to .pdf', 'Take a photo of the screen', 'Leave that part empty']),
    one('career.4', 'An online application form asks about something that does not apply to you. What is best?', ['Write “Not applicable”', 'Invent an answer', 'Close the form', 'Write your phone number again']),

    one('payments.2', 'A shop’s poster says: Paybill 400200, account number 7788. What goes in “account number”?', ['7788', '400200', 'Your own phone number', 'Your PIN']),
    type('payments.4', 'Your balance was KSh 2,300. You sent KSh 800 and were charged KSh 13. What is your balance now? Write the number only.', ['1487', '1,487', 'KSh 1487', 'KSh 1,487', 'Ksh. 1,487']),
    many('payments.5', 'Which of these keep your mobile money PIN safe?', ['Covering the screen while you type it', 'Changing it if someone has seen it', 'Not using your year of birth'], ['Saving it in your phone as “PIN”', 'Telling the agent so that they can type it']),
    one('payments.1', 'What should you check just before you confirm sending money?', ['The name and the amount shown on the screen', 'The time', 'Your battery level', 'The colour of the message']),
    one('payments.6', 'You sent money to the wrong person ten seconds ago. What is the first thing to do?', ['Ask your provider to reverse it, using the transaction code', 'Send the same amount again', 'Switch your phone off', 'Post the person’s number on social media']),
    one('payments.3', 'A payment message has no transaction code and comes from an ordinary phone number. What does that suggest?', ['It is probably false', 'It is from a new branch', 'The payment was very large', 'Your phone needs an update']),
    order('telehealth.2', 'Put these checks before a video consultation in order.', ['Connect to the internet', 'Open the clinic’s link', 'Allow the camera and microphone', 'Check that you can see and hear yourself', 'Wait for the doctor to join']),
    many('telehealth.7', 'You read your test results on a shared computer. What should you do before you leave?', ['Log out of the portal', 'Delete any results you downloaded', 'Clear the browsing history'], ['Print a spare copy for the next user', 'Leave the page open in case you come back']),
    one('telehealth.5', 'Your results in the portal include a word you do not understand. What is best?', ['Send the clinic a message through the portal and ask', 'Take a friend’s medicine', 'Post the results online and ask', 'Ignore them']),
    one('telehealth.4', 'Your room-mate is at home and your doctor is about to call. What is the best choice?', ['Go somewhere private, or use earphones and ask for some time alone', 'Put the call on loudspeaker', 'Take the call on the bus', 'Ask your room-mate to answer for you']),
    one('telehealth.3', 'The clinic’s video link asks you to pay a stranger before it opens. What should you do?', ['Stop, and phone the clinic on its published number', 'Pay, because you are late', 'Send your card details instead', 'Forward the link to your friends'])
  ]; }

  /* -> [{ skill, prompt, task }], task in the form a module holds */
  D.cats = function () {
    return sims().map(function (s) { return { skill: s.skill, prompt: s.prompt, task: { type: 'sim', env: s.env, setup: s.setup, rules: s.rules } }; }).concat(questions());
  };

})(window.DIGILIT);
