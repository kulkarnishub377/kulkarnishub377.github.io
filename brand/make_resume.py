"""Builds the resume in two lengths (one page and two pages) as PDF and DOCX from one content model.

Usage:  python brand/make_resume.py [out_dir]          (default: private/resume/2026-12)

Text marked **like this** is bold. The PDF needs PyMuPDF and Microsoft Edge or Chrome.
Layout rules, so applicant tracking systems can read the files: one column, no tables, text boxes, images or
page headers and footers, standard section names, bullets as real text, and no type below 10 pt.
"""
import sys, html, re, os, shutil, subprocess, pathlib, tempfile
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'private' / 'resume' / '2026-12'

# ─────────────────────────── content ───────────────────────────
# {'two': ..., 'one': ...} holds a text per version. A missing key leaves the item out of that version.
NAME = 'Shubham Kulkarni'
TITLE = 'Software Engineer, AI/ML'
CONTACT = [
    [('Pune, Maharashtra, India', None), ('+91 83080 03684', 'tel:+918308003684'),
     ('21shubhamkulkarni@gmail.com', 'mailto:21shubhamkulkarni@gmail.com')],
    [('linkedin.com/in/shubhkulk21', 'https://www.linkedin.com/in/shubhkulk21/'),
     ('github.com/kulkarnishub377', 'https://github.com/kulkarnishub377'),
     ('shubhamkulkarni.me', 'https://shubhamkulkarni.me')],
]
SUMMARY = {
    'two': 'AI/ML engineer with more than a year of computer vision work on Indian highways. Develops VIDES, which logs '
           '50,000+ unique vehicles a day, and VIDS, which detects 11 types of road incident. Core engineer on TMCS, '
           'which runs 26 camera streams on one GPU server. Work covers dataset labelling, model training, TensorRT '
           'optimization, backend code and on-site deployment. Also builds retrieval-augmented generation '
           '(RAG) apps. Open to relocation and remote work.',
    'one': 'AI/ML engineer with more than a year of computer vision work on Indian highways. Develops VIDES, which logs '
           '50,000+ unique vehicles a day, and is core engineer on TMCS, which runs 26 camera streams on one GPU server. '
           'Also builds retrieval-augmented generation (RAG) apps. Open to relocation and remote work.',
}
SKILLS = {
    'two': [
        ('Computer vision', 'Object detection (YOLO, RT-DETR), multi-object tracking (ByteTrack, Kalman filter), '
                            'automatic number plate recognition (ANPR), optical character recognition (OCR), vehicle '
                            're-identification, video analytics'),
        ('Machine learning', 'Deep learning, model training, dataset labelling, model evaluation, PyTorch, scikit-learn, '
                             'Hugging Face Transformers, OpenCV, NumPy'),
        ('Generative AI', 'Large language models (LLMs), RAG, LangChain, embeddings, vector search (FAISS), hybrid '
                          'search (BM25), reranking, LLM evaluation, Ollama, OpenAI API'),
        ('Model optimization and edge AI', 'TensorRT (FP16), ONNX, CUDA, NVIDIA Jetson (Orin Nano, Orin NX), GStreamer'),
        ('Programming and backend', 'Python, SQL, JavaScript, FastAPI, Flask, Django REST Framework, REST APIs'),
        ('Data and deployment', 'PostgreSQL, SQLite, Docker, Linux, systemd, Git, pytest, RTSP, ONVIF, MQTT, AWS IoT'),
    ],
    'one': [
        ('Computer vision', 'Object detection (YOLO, RT-DETR), multi-object tracking (ByteTrack), automatic number '
                            'plate recognition (ANPR), optical character recognition (OCR), vehicle re-identification, '
                            'OpenCV'),
        ('Machine learning', 'Deep learning, model training, dataset labelling, PyTorch, TensorRT, ONNX, CUDA, NVIDIA '
                             'Jetson'),
        ('Generative AI', 'Large language models (LLMs), RAG, LangChain, vector search (FAISS), hybrid search (BM25), '
                          'reranking'),
        ('Backend and tools', 'Python, SQL, JavaScript, FastAPI, Flask, REST APIs, PostgreSQL, Docker, Linux, Git, '
                              'pytest'),
    ],
}

JOB = {
    'title': 'Software Engineer, AI/ML',
    'where': ['Arya Omnitalk Wireless Solutions Pvt. Ltd. (Arvind Group)', 'Pune, India', 'Aug 2025 - Present'],
    'lead': [
        {'two': 'Develop two highway computer vision products, VIDES and VIDS; core engineer on a third, TMCS.'},
        {'two': 'Wrote and maintain 2,500+ automated tests across VIDES and TMCS.',
         'one': 'Develop VIDES and VIDS, work as core engineer on TMCS, and maintain 2,500+ automated tests.'},
    ],
    'groups': [
        {'name': 'VIDES: Video Incident Detection and Enforcement System',
         'tools': 'Python, PyTorch, YOLO, RT-DETR, PaddleOCR, ONNX, TensorRT, CUDA, OpenCV, GStreamer, Flask, PostgreSQL',
         'bullets': [
             {'two': 'Built the inference pipeline: 7 models (6 TensorRT FP16 engines and PP-OCRv4) record the number '
                     'plate, class, lane and speed of every vehicle and catch 18 types of violation and incident, '
                     'including missing helmets and seatbelts, triple riding, overspeeding and wrong-lane driving.',
              'one': 'Built the inference pipeline: 7 models (6 TensorRT FP16 engines and PP-OCRv4) record every plate '
                     'and speed and catch 18 types of violation and incident, from missing helmets to accidents.'},
             {'two': 'Deployed it with systemd on Jetson devices and GPU servers. On a corridor of about 100 km it logs '
                     '50,000+ unique vehicles a day at 90%+ ANPR accuracy.',
              'one': 'Deployed it on a corridor of about 100 km, where it logs 50,000+ unique vehicles a day at 90%+ '
                     'ANPR accuracy.'},
             {'two': 'Scaled it from 4 cameras on a Jetson Orin Nano to 12 on one RTX 5060 Ti. Profiling showed about '
                     '90% of frame time went on waiting for a GPU lock, so one shared pool of RT-DETR engines now '
                     'serves all cameras. Stale results are dropped and a hung engine is replaced.',
              'one': 'Scaled it from 4 cameras on a Jetson Orin Nano to 12 on one RTX 5060 Ti. About 90% of frame time '
                     'went on waiting for a GPU lock until a shared engine pool replaced the per-camera engines.'},
             {'two': 'Designed the ANPR path: YOLO finds the plate, PP-OCRv4 reads it, blurry crops score lower, and a '
                     'plate counts only after two matching reads.'},
             {'two': 'Split the AI service, the operator dashboard and the sync to the customer\'s traffic management '
                     'system (ATMS), so each restarts on its own. Detections reach the operator in under 150 ms.'},
         ]},
        {'name': 'VIDS: Video Incident Detection System',
         'tools': 'Python, YOLO, RT-DETR, ByteTrack, TensorRT, OpenCV, GStreamer, PostgreSQL',
         'bullets': [
             {'two': 'Developed detection of 11 incident types on wide overview cameras, among them stopped vehicles, '
                     'accidents, pedestrians, animals, debris and fire. The control room gets a snapshot and a clip.',
              'one': 'Developed detection of 11 incident types on overview cameras, such as stopped vehicles, '
                     'accidents and animals.'},
             {'two': 'Found why a dog on the road raised no alert: the tracker dropped weak new detections, and the dog '
                     'was only about 14 by 20 pixels at the model input. Shipped a config fix the same day, then a '
                     'better tracker, image tiling and a per-minute count of dropped detections.',
              'one': 'Found why a dog on the road raised no alert (tracker settings and object size) and shipped a fix '
                     'the same day.'},
         ]},
        {'name': 'TMCS: Traffic Monitoring Camera System',
         'tools': 'Python, FastAPI, PyTorch, YOLO, RT-DETR, ByteTrack, Kalman filter, ONVIF, RTSP, PostgreSQL',
         'bullets': [
             {'two': 'Worked on detection, tracking and the rule engine for pan-tilt-zoom (PTZ) highway cameras, '
                     'aligned with NHAI ATMS standards (2023). 7 rules check 11 object classes, and one GPU server runs '
                     '26 streams at once.',
              'one': 'Worked on detection, tracking and the rule engine for pan-tilt-zoom (PTZ) '
                     'cameras. 7 rules check 11 object classes, and one GPU server runs 26 streams at once.'},
             {'two': 'Reduced false alarms by linking riders to vehicles, filtering night glare and pausing rules while '
                     'a camera moves.'},
             {'two': 'Stored evidence as write-once images with SHA-256 hashes and the model and rule versions used.'},
             {'two': 'Cut PTZ preset loading from 2,500 ms to under 10 ms with one batched SQL upsert.'},
         ]},
        {'name': 'Vehicle re-identification for toll plazas',
         'tools': 'Python, PyTorch, OSNet, ResNet, FAISS, FastAPI, Docker',
         'bullets': [
             {'two': 'Wrote a search service that matches a vehicle at the toll exit with its entry photo, even if '
                     'the plate is unread. A search takes under 100 ms across 150,000+ candidates; FAISS IVF made '
                     'retrieval 30x faster.',
              'one': 'Wrote a search service (OSNet and ResNet embeddings, FAISS) that matches a vehicle at the toll '
                     'exit with its entry photo in under 100 ms across 150,000+ candidates.'},
         ]},
        {'name': 'Vehicle counting for multi-lane free-flow tolling', 'only': 'two',
         'tools': 'Python, YOLO, ByteTrack, TensorRT, NVIDIA Jetson, GStreamer, Flask, PostgreSQL',
         'bullets': [
             {'two': 'Developed a service that counts each vehicle once, by lane and in 7 classes, and marks wrong-way '
                     'drivers. Its custom ByteTrack never reuses a track ID. 300+ automated tests.'},
         ]},
    ],
}

PROJECTS = [
    {'name': 'DocuAI Studio', 'date': '2026',
     'link': ('github.com/kulkarnishub377/Document-AI---RAG-Pipeline',
              'https://github.com/kulkarnishub377/Document-AI---RAG-Pipeline'),
     'tools': 'Python, FastAPI, LangChain, FAISS, BM25, PaddleOCR, Ollama, Docker',
     'bullets': [
         {'two': 'Built a local app that answers questions about documents and cites the file and page. FAISS and BM25 '
                 'search together (hybrid retrieval), reciprocal rank fusion merges the results and a cross-encoder '
                 'reranks them.',
          'one': 'Built a local app that answers questions about documents and cites its sources. FAISS and BM25 search '
                 'together, a cross-encoder reranks the results, and Mistral runs through Ollama.'},
         {'two': 'Added OCR for scanned pages, 48 API endpoints and an evaluation page where an LLM grades the answers. '
                 'Mistral runs through Ollama, with the OpenAI API as an option.'},
     ]},
    {'name': 'Data Annotation Studio', 'date': '2026',
     'link': ('github.com/kulkarnishub377/Data_Annotation_Tool', 'https://github.com/kulkarnishub377/Data_Annotation_Tool'),
     'tools': 'Python, Flask, YOLO, SQLite, JavaScript',
     'bullets': [
         {'two': 'Released an open-source labelling tool that works offline. YOLO labels the images, a person corrects '
                 'them, and the set exports to YOLO or COCO. It auto-labels 100,000 images in 30 minutes on a Jetson '
                 'Orin NX.',
          'one': 'Released an open-source YOLO labelling tool that auto-labels 100,000 images in 30 minutes on a Jetson '
                 'Orin NX.'},
     ]},
    {'name': 'E-Zero smart bins', 'date': '2023', 'only': 'two',
     'link': ('github.com/kulkarnishub377/e_waste', 'https://github.com/kulkarnishub377/e_waste'),
     'tools': 'ESP32, MQTT, AWS IoT, Django',
     'bullets': [
         {'two': 'Led the team that won Smart India Hackathon 2023. The bins recognise the electronics dropped in, '
                 'measure weight and fill level, and report over MQTT, so collection is planned around full bins.'},
     ]},
    {'name': 'AgroNex AI', 'date': '2026', 'only': 'two',
     'link': ('github.com/kulkarnishub377/AgroNex-AI', 'https://github.com/kulkarnishub377/AgroNex-AI'),
     'tools': 'PyTorch, Hugging Face Transformers, scikit-learn, FastAPI, SQLite',
     'bullets': [
         {'two': 'Wrote a crop advisory app in English, Hindi and Marathi around a pretrained MobileNetV2 model. On 988 '
                 'leaf images it scored 94.8% top-1 accuracy and 0.948 macro F1. Below 0.50 confidence it gives no '
                 'treatment advice.'},
     ]},
    {'name': 'MHADA Pune Explorer', 'date': '2026',
     'link': ('mhadaexplore.app', 'https://mhadaexplore.app'),
     'tools': 'JavaScript, Cloudflare Workers, Schema.org',
     'bullets': [
         {'two': 'Launched an English and Marathi guide to a public housing lottery, with search across 268,000 '
                 'applications. It got 141,000 Google clicks in 3 months and 108,000 visits in 30 days.',
          'one': 'Launched an English and Marathi guide to a public housing lottery. It got 141,000 Google clicks in 3 '
                 'months.'},
     ]},
    {'name': 'Alumni Management Portal', 'date': '2024 - 2025', 'only': 'two',
     'link': ('github.com/kulkarnishub377/Alumni_Management_portal',
              'https://github.com/kulkarnishub377/Alumni_Management_portal'),
     'tools': 'Django REST Framework, PostgreSQL, JavaScript',
     'bullets': [
         {'two': 'Worked with two teammates on a portal that the college adopted. It serves 500+ alumni through 50+ REST '
                 'API endpoints. Composite and partial indexes cut the slowest query from 3,200 ms to 12 ms.'},
     ]},
]
EDUCATION = {
    'title': 'Bachelor of Engineering (B.E.), Electronics and Telecommunication',
    'where': ['Savitribai Phule Pune University (SPPU)', 'Ahilyanagar, India', 'Dec 2021 - Mar 2025'],
    'note': 'Dr. Vithalrao Vikhe Patil College of Engineering. First class.',
}
AWARDS = [
    {'two': 'Winner, Smart India Hackathon 2023: All India Rank 1 for the problem statement, as team lead (E-Zero)',
     'one': 'Winner, Smart India Hackathon 2023: All India Rank 1 for the problem statement, as team lead (smart e-waste '
            'bins)'},
    {'two': 'Runner-up, TIAA Global AI Hackathon: AI tool that scores investment risk',
     'one': 'Runner-up, TIAA Global AI Hackathon: AI tool that scores investment risk'},
    {'two': 'University Rank 2, SPPU Startup Olympiad 2025: JalTantra, smart irrigation with IoT and machine learning',
     'one': 'University Rank 2, SPPU Startup Olympiad 2025: smart irrigation with IoT and machine learning'},
]
CERTIFICATIONS = [
    {'two': 'Google Cloud Gen AI Academy APAC 2026, Cohort 2, Hack2skill (2026)'},
    {'two': 'Deploy Multi-Agent Architectures, Google (2026)'},
    {'two': 'Engineer AI Agents with Agent Development Kit (ADK), Google (2026)',
     'one': 'Engineer AI Agents with Agent Development Kit (ADK), Google (2026)'},
    {'two': 'Build AI Agents with Enterprise Databases, Google Cloud (2026)'},
    {'two': 'Getting Started with AI on Jetson Nano, NVIDIA Deep Learning Institute (2025)',
     'one': 'Getting Started with AI on Jetson Nano, NVIDIA Deep Learning Institute (2025)'},
]

# font sizes in pt, margins (top, side, bottom) in cm, gap = space above a section heading in pt
VARIANTS = {
    'one': {'file': 'Shubham_Kulkarni_Resume_1page', 'pages': 1, 'font': 10, 'margins': (1.3, 1.7, 1.2), 'gap': 6,
            'tools': False},
    'two': {'file': 'Shubham_Kulkarni_Resume_2page', 'pages': 2, 'font': 10.5, 'margins': (1.5, 1.9, 1.3), 'gap': 8.5,
            'tools': True},
}
DOC_TITLE = 'Shubham Kulkarni - Software Engineer, AI/ML - Resume'
FONT, NAVY, GREY, LINE = 'Calibri', '1F3A5F', '444444', 1.2


def shown(items, v):
    """Items that belong to this version."""
    return [i for i in items if i.get('only', v) == v]


def texts(items, v):
    return [i[v] for i in items if v in i]


def segs(text):
    """'a **b** c' -> [('a ', False), ('b', True), (' c', False)]"""
    return [(t, i % 2 == 1) for i, t in enumerate(re.split(r'\*\*', text)) if t]


def blocks(v, cfg):
    """The resume as a flat list of (kind, payload), shared by both writers so the files can't drift apart."""
    yield 'name', NAME
    yield 'title', TITLE
    for line in CONTACT: yield 'contact', line
    yield 'section', 'Summary'
    yield 'text', SUMMARY[v]
    yield 'section', 'Skills'
    for label, items in SKILLS[v]: yield 'skill', f'**{label}:** {items}'
    yield 'section', 'Work experience'
    yield 'entry', JOB['title']
    yield 'where', JOB['where']
    for t in texts(JOB['lead'], v): yield 'bullet', t
    for g in shown(JOB['groups'], v):
        yield 'group', g['name']
        if cfg['tools']: yield 'tools', 'Tools: ' + g['tools']
        for t in texts(g['bullets'], v): yield 'bullet', t
    yield 'section', 'Projects'
    for p in shown(PROJECTS, v):
        yield 'project', (p['name'], p['link'], p['date'])
        if cfg['tools']: yield 'tools', 'Tools: ' + p['tools']
        for t in texts(p['bullets'], v): yield 'bullet', t
    yield 'section', 'Education'
    yield 'entry', EDUCATION['title']
    yield 'where', EDUCATION['where']
    yield 'text', EDUCATION['note']
    yield 'section', 'Awards'
    for t in texts(AWARDS, v): yield 'bullet', t
    yield 'section', 'Certifications'
    for t in texts(CERTIFICATIONS, v): yield 'bullet', t


# space (before, after) each kind of paragraph in pt; the section value is replaced by cfg['gap']
SPACE = {'name': (0, 0), 'title': (0, 2), 'contact': (0, 0), 'section': (0, 2), 'text': (0, 0), 'skill': (0, 1),
         'entry': (0, 0), 'where': (0, 1.5), 'group': (3.5, 0.5), 'project': (3, 0.5), 'tools': (0, 1), 'bullet': (0, 1.2)}


# ─────────────────────────── DOCX ───────────────────────────
def build_docx(v, cfg, path):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21.0), Cm(29.7)
    top, side, bottom = cfg['margins']
    sec.left_margin = sec.right_margin = Cm(side)
    sec.top_margin, sec.bottom_margin = Cm(top), Cm(bottom)
    fs = cfg['font']

    def style(name, size, bold=False, color=None):
        s = doc.styles[name]
        s.font.name, s.font.size, s.font.bold, s.font.italic = FONT, Pt(size), bold, False
        fonts = s.element.get_or_add_rPr().get_or_add_rFonts()
        for k in list(fonts.attrib):
            if 'Theme' in k: del fonts.attrib[k]     # theme fonts would override Calibri
        for k in ('w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs'): fonts.set(qn(k), FONT)
        if color: s.font.color.rgb = RGBColor.from_string(color)
        f = s.paragraph_format
        f.space_before = f.space_after = Pt(0)
        f.line_spacing = LINE / 1.2207               # Calibri's own line height is 1.2207
        for bdr in s.element.findall('.//' + qn('w:pBdr')): bdr.getparent().remove(bdr)
        return s

    style('Normal', fs, color='111111')
    style('List Bullet', fs, color='111111')
    f = doc.styles['List Bullet'].paragraph_format
    f.left_indent, f.first_line_indent = Pt(12), Pt(-12)
    style('Title', 20, True, NAVY)
    style('Heading 1', 12, True, NAVY)
    style('Heading 2', fs + 0.5, True, '111111')
    style('Heading 3', fs, True, NAVY)

    cp = doc.core_properties
    cp.title, cp.author, cp.last_modified_by, cp.comments = DOC_TITLE, NAME, NAME, ''
    cp.subject, cp.language = 'Resume', 'en-IN'

    def rich(p, text, color=None):
        for t, b in segs(text):
            r = p.add_run(t); r.bold = b or None
            if color: r.font.color.rgb = RGBColor.from_string(color)

    def link(p, text, url, bold=None):
        rid = p.part.relate_to(url, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
                               is_external=True)
        h = OxmlElement('w:hyperlink'); h.set(qn('r:id'), rid)
        r = p.add_run(text); r.font.color.rgb, r.font.size, r.bold = RGBColor.from_string(NAVY), Pt(fs), bold
        h.append(r._r); p._p.append(h)

    def joined(p, parts, bold=None):
        for i, (t, u) in enumerate(parts):
            if i: p.add_run(' | ').bold = bold
            if u: link(p, t, u, bold)
            else: p.add_run(t).bold = bold

    styles = {'name': 'Title', 'section': 'Heading 1', 'entry': 'Heading 2', 'project': 'Heading 2', 'group': 'Heading 3',
              'bullet': 'List Bullet'}
    last = 0
    for kind, x in blocks(v, cfg):
        p = doc.add_paragraph(style=styles.get(kind, 'Normal'))
        before, after = SPACE[kind]
        if kind == 'section': before = cfg['gap']
        before, last = max(before - last, 0), after     # Word adds the two gaps, CSS keeps the larger one
        p.paragraph_format.space_before, p.paragraph_format.space_after = Pt(before), Pt(after)
        p.paragraph_format.keep_with_next = kind in ('section', 'entry', 'where', 'group', 'project', 'tools')
        p.paragraph_format.keep_together = p.paragraph_format.widow_control = True
        if kind == 'contact': joined(p, x)
        elif kind == 'where': joined(p, [(t, None) for t in x])
        elif kind == 'project':
            name, lk, date = x
            p.add_run(name)
            p.add_run(' | ').bold = False
            joined(p, [lk, (date, None)], False)
        elif kind == 'title': r = p.add_run(x); r.bold, r.font.size = True, Pt(12)
        elif kind == 'tools': rich(p, x, GREY)
        else: rich(p, x)
    for z in doc.settings.element.findall(qn('w:zoom')): z.set(qn('w:percent'), '100')
    doc.save(path)


# ─────────────────────────── HTML and PDF ───────────────────────────
def build_html(v, cfg, path):
    e = html.escape
    # hyphenated words stay on one line, so text extraction doesn't turn 'cross-encoder' into 'crossencoder'
    nb = lambda x: re.sub(r'[^\s(]+-[^\s,.;:)]+', lambda m: f'<span class="nw">{m.group(0)}</span>', e(x, quote=False))
    rich = lambda t: ''.join(f'<b>{nb(s)}</b>' if b else nb(s) for s, b in segs(t))
    a = lambda t, u: f'<a href="{e(u)}">{e(t)}</a>' if u else f'<span class="nw">{e(t)}</span>'
    row = lambda parts: ' | '.join(a(t, u) for t, u in parts)
    tag = {'name': 'h1', 'section': 'h2', 'entry': 'h3', 'project': 'h3', 'group': 'h4', 'bullet': 'li'}

    out, in_list = [], False
    for kind, x in blocks(v, cfg):
        if (kind == 'bullet') != in_list:
            in_list = not in_list
            out.append('<ul>' if in_list else '</ul>')
        if kind == 'contact': body = row(x)
        elif kind == 'where': body = row([(t, None) for t in x])
        elif kind == 'project': body = f'{e(x[0])}<span class="rest"> | {row([x[1], (x[2], None)])}</span>'
        else: body = rich(x)
        t = tag.get(kind, 'p')
        out.append(f'<{t} class="{kind}">{body}</{t}>')
    if in_list: out.append('</ul>')

    top, side, bottom = cfg['margins']; fs = cfg['font']
    space = '\n'.join(f'.{k} {{ margin: {cfg["gap"] if k == "section" else b}pt 0 {af}pt; }}' for k, (b, af) in SPACE.items())
    css = f"""
@page {{ size: A4; margin: {top * 10:.1f}mm {side * 10:.1f}mm {bottom * 10:.1f}mm; }}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
body {{ font: {fs}pt/{LINE} Calibri, Carlito, Arial, sans-serif; color: #111; hyphens: manual;
       font-variant-ligatures: none; font-feature-settings: 'liga' 0, 'clig' 0; orphans: 2; widows: 2; }}
a {{ color: #{NAVY}; text-decoration: none; white-space: nowrap; }}
h1 {{ font-size: 20pt; color: #{NAVY}; }}
.title {{ font-size: 12pt; font-weight: 700; }}
h2 {{ font-size: 12pt; color: #{NAVY}; }}
h3 {{ font-size: {fs + 0.5}pt; }}
h4 {{ font-size: {fs}pt; color: #{NAVY}; }}
h1, h2, h3, h4 {{ break-after: avoid; }}
.where, .tools {{ break-after: avoid; }}
.rest {{ font-weight: 400; font-size: {fs}pt; }}
.tools {{ color: #{GREY}; }}
.nw {{ white-space: nowrap; }}
ul {{ list-style: none; }}
li {{ padding-left: 12pt; text-indent: -12pt; break-inside: avoid; }}
li::before {{ content: '\\2022'; display: inline-block; width: 12pt; text-indent: 0; }}
{space}
"""
    path.write_text(f'<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><title>{e(DOC_TITLE)}</title>'
                    f'<style>{css}</style></head><body>\n' + '\n'.join(out) + '\n</body></html>', encoding='utf-8')


def find_browser():
    for c in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
              r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
              r'C:\Program Files\Google\Chrome\Application\chrome.exe'):
        if os.path.exists(c): return c
    return shutil.which('msedge') or shutil.which('google-chrome') or shutil.which('chromium')


def to_pdf(html_path, pdf_path):
    """Prints the page, sets title and author, and packs the file. Returns the page count, or None without a browser."""
    b = find_browser()
    if not b: return None
    raw = html_path.with_suffix('.raw.pdf')
    subprocess.run([b, '--headless', '--disable-gpu', '--no-first-run', f'--user-data-dir={html_path.parent / "profile"}',
                    '--no-pdf-header-footer', f'--print-to-pdf={raw}', html_path.resolve().as_uri()],
                   check=False, capture_output=True, timeout=50)
    if not raw.exists(): return None
    import fitz                                      # PyMuPDF
    with fitz.open(str(raw)) as d:
        d.set_metadata({'title': DOC_TITLE, 'author': NAME, 'subject': 'Resume'})
        d.save(str(pdf_path), garbage=4, deflate=True, deflate_fonts=True, use_objstms=1)
        return len(d)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        for v, cfg in VARIANTS.items():
            build_docx(v, cfg, OUT / (cfg['file'] + '.docx'))
            page = pathlib.Path(tmp) / (cfg['file'] + '.html')
            build_html(v, cfg, page)
            n = to_pdf(page, OUT / (cfg['file'] + '.pdf'))
            note = 'no PDF: Edge or Chrome not found or failed' if n is None else f'{n} page(s)'
            if n not in (None, cfg['pages']): note += f', expected {cfg["pages"]}: cut or add content'
            print(f'{cfg["file"]}.docx / .pdf  {note}')


if __name__ == '__main__':
    main()
