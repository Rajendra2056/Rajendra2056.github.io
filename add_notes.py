#!/usr/bin/env python3
"""Adds new PDFs to the notes library.

How to use:
  1. Copy the new PDF (or image) into the pdfs/ folder.
  2. Run:  python add_notes.py
  3. Answer the questions. It updates data/notes.json, which the site reads.
  4. Commit and push as usual.

It needs the 'pdfinfo' tool (part of poppler) only to count pages. If it is missing,
the page count is set to 1 and you can edit data/notes.json by hand.
"""
import json, os, re, subprocess, datetime

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, 'data', 'notes.json')
KINDS = ['Chapter notes', 'Question sets', 'Numericals', 'Important questions']

notes = json.load(open(DATA, encoding='utf8'))
known = {n['file'] for n in notes}
folder = os.path.join(ROOT, 'pdfs')
new = [f for f in sorted(os.listdir(folder)) if f.lower().endswith(('.pdf', '.jpg', '.jpeg', '.png')) and 'pdfs/' + f not in known]

if not new:
    print('No new files found in pdfs/. Every file is already in the library.')
    raise SystemExit

def ask(prompt, options=None, default=None):
    while True:
        hint = f' [{default}]' if default else ''
        v = input(f'{prompt}{hint}: ').strip() or (default or '')
        if options and v not in options:
            print('  Please choose one of:', ', '.join(options)); continue
        if v: return v

for f in new:
    print(f'\nNew file: {f}')
    if input('Add it to the library? (Y/n) ').strip().lower() == 'n':
        continue
    path = 'pdfs/' + f
    title = ask('Title (for example "Chapter 5 · Heat")', default=os.path.splitext(f)[0])
    cls = int(ask('Class (7, 8, 9 or 10)', ['7', '8', '9', '10']))
    subject = ask('Subject (Science or Computer)', ['Science', 'Computer'])
    print('Types:', ', '.join(f'{i + 1}={k}' for i, k in enumerate(KINDS)))
    kind = KINDS[int(ask('Type number', [str(i + 1) for i in range(len(KINDS))], '1')) - 1]
    pages = 1
    if f.lower().endswith('.pdf'):
        try:
            out = subprocess.run(['pdfinfo', os.path.join(folder, f)], capture_output=True, text=True).stdout
            pages = int(re.search(r'Pages:\s+(\d+)', out).group(1))
        except Exception:
            print('  (could not count pages, using 1)')
    notes.append(dict(title=title, cls=cls, subject=subject, kind=kind, file=path, pages=pages,
                      size=os.path.getsize(os.path.join(folder, f)), added=datetime.date.today().isoformat()))
    print('  Added.')

json.dump(notes, open(DATA, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
print(f'\nSaved. The library now lists {len(notes)} notes.')
