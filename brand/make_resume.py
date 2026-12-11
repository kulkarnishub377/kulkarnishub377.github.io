"""Builds the resume in two lengths (one page and detailed) as DOCX, HTML and PDF from one content model.

Usage:  python brand/make_resume.py [out_dir]          (default: private/resume)
Text marked **like this** is bold. PDF needs Microsoft Edge or Chrome installed.
"""
import sys, html, re, os, shutil, subprocess, pathlib
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'private' / 'resume'
OUT.mkdir(parents=True, exist_ok=True)

# ─────────────────────────── content ───────────────────────────
NAME = 'SHUBHAM KULKARNI'
TITLE = 'Software Engineer, AI/ML  |  Machine Learning  ·  Computer Vision  ·  LLMs & RAG  ·  Model Deployment'
CONTACT = [
    [('Pune, Maharashtra, India', None), ('+91 83080 03684', None),
     ('21shubhamkulkarni@gmail.com', 'mailto:21shubhamkulkarni@gmail.com')],
    [('linkedin.com/in/shubhkulk21', 'https://www.linkedin.com/in/shubhkulk21/'),
     ('github.com/kulkarnishub377', 'https://github.com/kulkarnishub377'),
     ('shubhamkulkarni.me', 'https://shubhamkulkarni.me')],
]
SUMMARY = {
    'detailed':
        'AI/ML engineer who takes models from training to production. Developer of **VIDS**, a 7-model computer-vision '
        'system that tracks **50,000+ vehicles a day** on a national highway, scaled from 4 cameras on a Jetson Orin '
        'Nano to 12 on a single GPU; core engineer on **TMCS**, NHAI ATMS-aligned incident detection across 26 live '
        'camera streams. Own the full lifecycle (data, model training, TensorRT optimization, APIs, testing, deployment '
        'and monitoring) and build LLM, RAG and agent applications with LangChain and vector search. National Champion '
        '(AIR 1), Smart India Hackathon 2023.',
    'onepage':
        'AI/ML engineer who takes models from training to production. Developer of **VIDS**, a 7-model computer-vision '
        'system tracking **50,000+ vehicles a day** on a national highway, and core engineer on **TMCS** (26 live camera '
        'streams). Own the full lifecycle, from data and model training to TensorRT optimization, APIs and deployment; '
        'also build RAG and agent applications with LangChain and vector search.',
    'dhl':
        'AI engineer who turns real operational problems into Python AI systems that run in production. Build GenAI '
        'applications with LangChain, Gemini and Google ADK: a RAG app that grounds every answer in retrieved, cited '
        'sources (hybrid retrieval + reranking), and a **multi-agent Gemini platform on Vertex AI**. At work, developer '
        'of **VIDS**, a 7-model system tracking **50,000+ vehicles a day** on a national highway, and core engineer on '
        '**TMCS** (26 live camera streams), owning each from problem breakdown to APIs, testing and deployment. '
        'National Champion (AIR 1), Smart India Hackathon 2023.',
}
SKILLS = [
    ('AI & ML', 'Machine Learning, Deep Learning, Computer Vision, Object Detection, Object Tracking, OCR, NLP, LLMs, '
                'RAG, AI Agents, Model Training, Model Optimization (ONNX → TensorRT FP16)'),
    ('Languages & Libraries', 'Python, SQL, JavaScript, PyTorch, NumPy, scikit-learn, OpenCV, Ultralytics YOLO, '
                              'PaddleOCR'),
    ('LLM & Retrieval', 'LangChain, Gemini, Ollama, Embeddings, Vector Search (FAISS, Qdrant), Hybrid Search (BM25 + RRF), '
                        'Cross-Encoder Reranking, Google Cloud (Vertex AI, BigQuery)'),
    ('Backend & Deployment', 'FastAPI, Flask, Django REST Framework, REST APIs, Microservices, PostgreSQL, Redis, '
                             'Docker, Linux, Git, pytest, CUDA, NVIDIA Jetson, GStreamer, Monitoring (Prometheus)'),
]
SKILLS_ONEPAGE = [
    ('AI & ML', 'Machine Learning, Deep Learning, Computer Vision, Object Detection & Tracking, OCR, NLP, LLMs, RAG, '
                'Model Training'),
    ('Languages & Libraries', 'Python, SQL, JavaScript, PyTorch, NumPy, OpenCV, Ultralytics YOLO, PaddleOCR'),
    ('LLM & Retrieval', 'LangChain, Ollama, Embeddings, Vector Search (FAISS), Hybrid Search (BM25 + RRF), Reranking'),
    ('Model Deployment', 'ONNX, TensorRT FP16, CUDA, NVIDIA Jetson, GStreamer, Docker, Linux, Git, pytest'),
    ('Backend', 'FastAPI, Flask, REST APIs, PostgreSQL'),
]
SKILLS_GENAI = [
    ('Generative AI', 'LLMs (Gemini, Mistral), Prompt Engineering, RAG (hybrid retrieval, cross-encoder reranking, '
                      'cited answers), AI Agents & Multi-Agent Orchestration, Google ADK, LangChain, Ollama'),
    ('Retrieval & Data', 'Embeddings, Vector Search (FAISS, Qdrant), Hybrid Search (BM25 + RRF), SQL, PostgreSQL, '
                         'Redis, BigQuery'),
    ('Languages & ML', 'Python, SQL, JavaScript, PyTorch, NumPy, scikit-learn, OpenCV, Computer Vision, OCR, NLP'),
    ('Backend & Delivery', 'FastAPI, Flask, REST APIs, Microservices, Docker, Linux, Git, GitHub Actions (CI/CD), '
                           'pytest, Prometheus, Google Cloud (Vertex AI)'),
    ('Model Deployment', 'PyTorch → ONNX → TensorRT FP16, CUDA, NVIDIA Jetson, GStreamer'),
]
SKILLS_CV = ('Computer Vision', 'YOLO, RT-DETR, ByteTrack, Kalman Filter, ANPR, Re-Identification '
                                '(OSNet), RTSP/ONVIF video pipelines, Data Annotation')

JOB = {
    'title': 'Software Engineer, AI/ML',
    'org': 'Arya Omnitalk Wireless Solutions Pvt. Ltd. (Arvind Group), Pune',
    'dates': 'Aug 2025 – Present',
    'lead': {
        'detailed': 'Own two production AI systems end to end, from data and model training to TensorRT optimization, '
                    'backend services and on-site deployment on Jetson devices and Linux GPU servers; wrote and '
                    'maintain **2,500+ automated tests** across them.',
        'onepage': 'Own two production AI systems end to end, from training and TensorRT optimization to backend '
                   'services and on-site deployment; wrote and maintain **2,500+ automated tests**.',
        'dhl': 'Own two production AI systems end to end in Python, from breaking a field problem into model and rule '
               'components to TensorRT optimization, FastAPI services and on-site deployment; wrote and maintain '
               '**2,500+ automated tests** across them.',
    },
    'groups': [
        {'name': 'VIDS — Edge Enforcement & Incident Detection',
         'stack': 'Python, PyTorch, ONNX, TensorRT, CUDA, YOLO, RT-DETR, PaddleOCR, OpenCV, NumPy, GStreamer, Jetson Orin, Linux, '
                  'PostgreSQL',
         'bullets': [
             {'detailed': 'Engineered a **7-model inference pipeline** (6 TensorRT FP16 engines exported PyTorch → ONNX → '
                          'TensorRT, + PP-OCRv4 on CUDA) that reads '
                          'the plate and speed of every vehicle and detects **18 violation and incident types**, from '
                          'helmet and seatbelt checks to wrong-way driving, accidents and debris; it logs **50,000+ '
                          'unique vehicles a day** across a ~100 km corridor at **90%+ ANPR accuracy**.',
              'onepage': 'Engineered a **7-model inference pipeline** (6 TensorRT FP16 engines via ONNX + PP-OCRv4) that reads '
                         'every plate and speed and detects **18 violation and incident types**; logs **50,000+ vehicles '
                         'a day** across a ~100 km corridor at **90%+ ANPR accuracy**.'},
             {'detailed': 'Scaled the system **from 4 cameras on a Jetson Orin Nano** (126 ms median detect-and-track) '
                          '**to 12 cameras on one RTX 5060 Ti** with every detector on. Profiling showed ~90% of frame '
                          'time spent waiting on a GPU lock; replaced per-camera RT-DETR engines with a **shared engine '
                          'pool** with stale-result dropping and hung-engine recovery.',
              'onepage': 'Scaled the system **from 4 cameras on a Jetson Orin Nano to 12 on one RTX 5060 Ti** by '
                         'profiling a GPU-lock bottleneck (~90% of frame time) and replacing per-camera engines with a '
                         '**shared engine pool**.'},
             {'detailed': 'Diagnosed a missed animal-on-road alert down to tracker score fusion and small objects at a '
                          '640 px input; **shipped a same-day hotfix**, then ported a tracker that keeps weak new '
                          'tracks, added tiled inference for wide areas, and instrumented per-minute counters for every '
                          'dropped detection.',
              'onepage': 'Diagnosed a missed field alert down to tracker score fusion and small-object resolution; '
                         '**shipped a same-day hotfix**, then added tiled inference and per-minute drop counters.'},
             {'detailed': 'Designed the ANPR decision path: plate detection, PP-OCRv4 recognition, blur penalty and '
                          '**2-read consensus**; ran helmet and seatbelt models in parallel worker pools on bounded '
                          'queues, joined per vehicle by a timed finalizer.'},
             {'detailed': 'Split the system into **3 microservices** (AI backend, Flask + Socket.IO dashboard, ATMS '
                          'sync) that share no code and talk only through PostgreSQL, SSE and a REST control API; '
                          'dashboard alerts arrive in **under 150 ms**, and every finished detection syncs to the '
                          'customer. Deployed with systemd on Jetson and Linux GPU servers.',
              'dhl': 'Split the system into **3 microservices** (AI backend, Flask dashboard, ATMS sync) that talk only '
                     'through PostgreSQL, SSE and a REST API; alerts reach the control room in **under 150 ms**.'},
         ]},
        {'name': 'TMCS — Highway Incident Detection (NHAI ATMS 2023)',
         'stack': 'FastAPI, asyncpg, PostgreSQL, YOLO, RT-DETR, ByteTrack + Kalman filter, RTSP/ONVIF',
         'bullets': [
             {'detailed': 'Developed the detection and rule engine: YOLO for vehicles and RT-DETR for people, animals '
                          'and debris, time-based tracking and **7 incident rules over 11 object classes**, processing '
                          '**26 camera streams concurrently** on one GPU server.',
              'onepage': 'Developed the detection and rule engine: YOLO + RT-DETR, time-based tracking and **7 incident '
                         'rules over 11 classes**, processing **26 camera streams concurrently** on one GPU server.'},
             {'detailed': 'Reduced false alarms by linking riders to their vehicles so they never trigger pedestrian '
                          'alerts, adding a night-glare filter, and making analytics PTZ-aware so zones pause and '
                          'reload whenever a camera moves.',
              'onepage': 'Reduced false alarms with rider-to-vehicle linking, a night-glare filter and PTZ-aware camera zones.'},
             {'detailed': 'Hardened reliability and auditability: write-once evidence with SHA-256 and model/rule '
                          'version tracing, an ONVIF circuit breaker for dead cameras, and preset loading cut **from '
                          '2,500 ms to under 10 ms** with a single batched upsert; 459 automated tests.'},
         ]},
        {'name': 'Vehicle Re-Identification & Forensic Search',
         'stack': 'PyTorch, OSNet, FAISS IVF, FastAPI, Docker',
         'bullets': [
             {'detailed': 'Created a stateless re-identification service with 512-d OSNet embeddings and FAISS IVF '
                          'indexing: **30x faster retrieval**, under 100 ms per search across **150,000+ candidates**.',
              'onepage': 'Created a stateless re-ID search service (512-d OSNet embeddings, FAISS IVF): **30x faster '
                         'retrieval**, under 100 ms per search across **150,000+ candidates**.'},
         ]},
    ],
}

PROJECTS = [
    {'name': 'DocuAI Studio — Document AI + RAG', 'stack': 'FastAPI, LangChain, FAISS, BM25, PaddleOCR, Ollama, Docker',
     'dates': '2026', 'link': ('github.com/kulkarnishub377/Document-AI---RAG-Pipeline',
                               'https://github.com/kulkarnishub377/Document-AI---RAG-Pipeline'),
     'detailed': 'Developed a local document Q&A app where the LLM answers only from retrieved context, with citations: **hybrid retrieval** (FAISS + BM25 fused with '
                 'RRF) and cross-encoder reranking, OCR for scanned pages and a knowledge-graph view; exposes 48 API '
                 'endpoints and runs Mistral locally through Ollama.',
     'onepage': 'Local RAG app with cited answers: **hybrid retrieval** (FAISS + BM25 with RRF) and cross-encoder '
                'reranking, OCR for scanned pages; runs Mistral locally through Ollama.'},
    {'name': 'Data Annotation Studio — open source', 'stack': 'Python, Flask, Ultralytics, SQLite, PyInstaller',
     'dates': '2026', 'link': ('github.com/kulkarnishub377/Data_Annotation_Tool',
                               'https://github.com/kulkarnishub377/Data_Annotation_Tool'),
     'detailed': 'Released an offline labelling tool with YOLO auto-labelling (v8/11/26), box and polygon labels, a '
                 '7-check dataset health report, YOLO/COCO export and in-browser training; **auto-labels 100,000 '
                 'images in 30 minutes** on a Jetson Orin NX (74 tests).',
     'onepage': 'Offline labelling tool with YOLO auto-labelling, dataset health checks, YOLO/COCO export and '
                'in-browser training; **auto-labels 100,000 images in 30 minutes** on a Jetson Orin NX.'},
    {'name': 'MHADA Pune Explorer — live product', 'stack': 'JavaScript, Cloudflare Workers, Schema.org',
     'dates': '2026', 'link': ('mhadaexplore.app', 'https://mhadaexplore.app'),
     'detailed': 'Launched an English/Marathi guide to the MHADA Pune 2026 housing lottery with a scheme finder, search '
                 'across 2.68 lakh draft-list applications and an EMI calculator: **141K Google clicks and 1.56M '
                 'impressions in 3 months** (avg. position 4.9), 34.8K Microsoft Copilot citations, 238K impressions in '
                 'Google AI features and **108K visits in 30 days**.',
     'onepage': 'Launched a bilingual guide to the MHADA Pune 2026 housing lottery (search across 2.68 lakh '
                'applications): **141K Google clicks in 3 months and 108K visits in 30 days**.'},
    {'name': 'OmniSight — Multi-Modal Incident Intelligence', 'stack': 'FastAPI, PostgreSQL, Qdrant, Redis, Prometheus, Docker Compose',
     'dates': '2026', 'link': ('github.com/kulkarnishub377/OmniSight', 'https://github.com/kulkarnishub377/OmniSight'),
     'detailed': 'Prototyped an event-driven platform that fuses camera, IoT, audio and procedure-document signals and '
                 'runs an AI agent with Qdrant vector memory to investigate each event; 29 REST API endpoints '
                 'with Prometheus monitoring.'},
    {'name': 'Alumni Management Portal — adopted by the college', 'stack': 'Django REST Framework, PostgreSQL, JWT',
     'dates': '2024 – 2025', 'link': ('github.com/kulkarnishub377/Alumni_Management_portal',
                                      'https://github.com/kulkarnishub377/Alumni_Management_portal'),
     'detailed': 'Delivered a role-based platform for 500+ alumni (19 models, 50+ REST APIs, 4 dashboards); **cut query '
                 'time from 3,200 ms to 12 ms** with composite indexes.'},
    {'name': 'CivicMind — Multi-Agent GenAI on Google Cloud', 'stack': 'Gemini 2.5, Vertex AI, BigQuery, FastAPI, scikit-learn, Docker',
     'dates': '2026', 'link': ('github.com/kulkarnishub377/CivicMind', 'https://github.com/kulkarnishub377/CivicMind'),
     'detailed': 'Built a decision-support platform where **4 Gemini agents** on Vertex AI assess city risks and a RAG '
                 'assistant explains each recommendation in plain language, with confidence bounds and driver analysis '
                 'on every output; **30 API endpoints** on FastAPI with Pydantic validation, pytest and GitHub Actions '
                 'CI/CD.'},
]
EDUCATION = ('B.E., Electronics & Telecommunication — First Class', 'Savitribai Phule Pune University (SPPU)',
             'Dec 2021 – Mar 2025', 'Dr. Vithalrao Vikhe Patil College of Engineering, Ahilyanagar')
ACHIEVEMENTS = [
    {'detailed': '**National Champion (AIR 1), Smart India Hackathon 2023:** led the team that built an AI e-waste '
                 'sorting and collection system.',
     'onepage': '**National Champion (AIR 1), Smart India Hackathon 2023**, team lead (AI e-waste sorting)  ·  '
                '**Global Runner-Up, TIAA Global AI Hackathon** (AI investment risk scoring)  ·  **University Rank 2, '
                'SPPU Startup Olympiad 2025** (IoT + ML smart irrigation)'},
    {'detailed': '**Global Runner-Up, TIAA Global AI Hackathon:** built an AI tool for investment risk scoring.'},
    {'detailed': '**University Rank 2, SPPU Startup Olympiad 2025:** JalTantra, an IoT + ML smart-irrigation system.'},
    {'detailed': '**Certifications:** Google Cloud Gen AI Academy APAC 2026 (Hack2skill) · Deploy Multi-Agent '
                 'Architectures, Google (2026) · Engineer AI Agents with ADK, Google (2026) · Build AI Agents with '
                 'Enterprise Databases, Google Cloud (2026) · Getting Started with AI on Jetson Nano, NVIDIA DLI (2025)',
     'onepage': '**Certifications:** Google Cloud Gen AI Academy 2026 · Google AI Agents: ADK, Multi-Agent, '
                'Enterprise DBs (2026) · NVIDIA DLI Jetson (2025)'},
]

VARIANTS = {
    # one page: tighter text, fewer bullets, 3 projects
    'onepage': {'file': 'Shubham_Kulkarni_Resume', 'font': 9.8, 'margins': (1.0, 1.45, 0.9),
                'bullets': {0: [0, 1, 2], 1: [0, 1], 2: [0]}, 'projects': [0, 1, 2], 'cv_skills': False, 'compact': True},
    # detailed: every bullet, all projects
    'detailed': {'file': 'Shubham_Kulkarni_Resume_Detailed', 'font': 10.2, 'margins': (1.4, 1.7, 1.3),
                 'bullets': None, 'projects': [0, 5, 3, 1, 2, 4], 'cv_skills': True},
    # DHL IT Services GenAI roles (AV-395730/32/33): GenAI first, CivicMind added, CV detail trimmed
    'dhl': {'file': 'Shubham_Kulkarni_Resume_DHL_GenAI', 'font': 10.2, 'margins': (1.4, 1.7, 1.3),
            'title': 'AI Engineer  |  Python  ·  Generative AI  ·  LLMs, RAG & AI Agents  ·  Production Deployment',
            'skills': SKILLS_GENAI, 'bullets': {0: [0, 1, 2, 4], 1: [0, 1], 2: [0]},
            'projects': [0, 5, 3, 1, 2], 'cv_skills': False},
}


def pick(item, v):
    return item.get(v) or item.get('detailed')


def segs(text):
    """'a **b** c' -> [('a ', False), ('b', True), (' c', False)]"""
    return [(t, i % 2 == 1) for i, t in enumerate(re.split(r'\*\*', text)) if t]


# ─────────────────────────── DOCX ───────────────────────────
NAVY, GREY, FONT = RGBColor(0x1F, 0x3A, 0x5F), RGBColor(0x44, 0x44, 0x44), 'Calibri'


def build_docx(v, cfg, path):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21.0), Cm(29.7)
    top, side, bottom = cfg['margins']
    sec.left_margin = sec.right_margin = Cm(side)
    sec.top_margin, sec.bottom_margin = Cm(top), Cm(bottom)
    text_w = sec.page_width - sec.left_margin - sec.right_margin
    fs = cfg['font']
    for name in ('Normal', 'List Bullet'):
        s = doc.styles[name]; s.font.name = FONT; s.font.size = Pt(fs)
        s.element.get_or_add_rPr().get_or_add_rFonts().set(qn('w:eastAsia'), FONT)
        s.paragraph_format.space_before = Pt(0); s.paragraph_format.line_spacing = 1.05
    doc.styles['Normal'].paragraph_format.space_after = Pt(0)
    doc.styles['List Bullet'].paragraph_format.space_after = Pt(1.5)
    cp = doc.core_properties
    cp.title, cp.author = 'Shubham Kulkarni — Software Engineer, AI/ML Resume', 'Shubham Kulkarni'
    cp.keywords = ('AI/ML Engineer, Machine Learning Engineer, Software Engineer AI/ML, Computer Vision, Deep Learning, '
                   'LLM, RAG, LangChain, FAISS, PyTorch, TensorRT, YOLO, RT-DETR, FastAPI, PostgreSQL, Docker, Edge AI')

    def run(p, text, bold=False, italic=False, size=None, color=None):
        r = p.add_run(text); r.bold, r.italic = bold, italic
        if size: r.font.size = Pt(size)
        if color: r.font.color.rgb = color

    def rich(p, text):
        for t, b in segs(text): run(p, t, bold=b)

    def link(p, text, url, size=None):
        rid = p.part.relate_to(url, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',
                               is_external=True)
        h = OxmlElement('w:hyperlink'); h.set(qn('r:id'), rid)
        r = OxmlElement('w:r'); rpr = OxmlElement('w:rPr')
        c = OxmlElement('w:color'); c.set(qn('w:val'), '1F3A5F'); rpr.append(c)
        if size:
            sz = OxmlElement('w:sz'); sz.set(qn('w:val'), str(int(size * 2))); rpr.append(sz)
        r.append(rpr); t = OxmlElement('w:t'); t.text = text; t.set(qn('xml:space'), 'preserve'); r.append(t)
        h.append(r); p._p.append(h)

    def para(space_before=0, keep=False, align=None, tab=False):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(space_before)
        p.paragraph_format.keep_with_next = keep
        if align is not None: p.alignment = align
        if tab: p.paragraph_format.tab_stops.add_tab_stop(text_w, WD_TAB_ALIGNMENT.RIGHT)
        return p

    def heading(text):
        p = para(7, keep=True); p.paragraph_format.space_after = Pt(3)
        run(p, text.upper(), bold=True, size=fs + 0.5, color=NAVY)
        ppr = p._p.get_or_add_pPr(); bdr = OxmlElement('w:pBdr'); bt = OxmlElement('w:bottom')
        for k, val in (('val', 'single'), ('sz', '8'), ('space', '1'), ('color', '1F3A5F')): bt.set(qn('w:' + k), val)
        bdr.append(bt)
        ppr.insert_element_before(bdr, 'w:shd', 'w:tabs', 'w:suppressAutoHyphens', 'w:kinsoku', 'w:wordWrap',
                                  'w:overflowPunct', 'w:topLinePunct', 'w:autoSpaceDE', 'w:autoSpaceDN', 'w:bidi',
                                  'w:adjustRightInd', 'w:snapToGrid', 'w:spacing', 'w:ind', 'w:contextualSpacing',
                                  'w:mirrorIndents', 'w:suppressOverlap', 'w:jc', 'w:textDirection',
                                  'w:textAlignment', 'w:textboxTightWrap', 'w:outlineLvl', 'w:divId', 'w:cnfStyle',
                                  'w:rPr', 'w:sectPr', 'w:pPrChange')

    def bullet(text):
        p = doc.add_paragraph(style='List Bullet'); p.paragraph_format.keep_together = True; rich(p, text)

    def dated(left_bold, left_rest, dates, rest_italic=False, space=3):
        p = para(space, keep=True, tab=True)
        run(p, left_bold, bold=True, size=fs + 0.5)
        run(p, '  |  ' + left_rest, italic=rest_italic, size=fs - 0.5 if rest_italic else fs + 0.5,
            color=GREY if rest_italic else None)
        run(p, '\t' + dates, bold=True, size=fs, color=NAVY)

    p = para(align=WD_ALIGN_PARAGRAPH.CENTER); run(p, NAME, bold=True, size=20, color=NAVY)
    p = para(align=WD_ALIGN_PARAGRAPH.CENTER); p.paragraph_format.space_after = Pt(2)
    run(p, cfg.get('title', TITLE), bold=True, size=fs + 0.8, color=GREY)
    for line in CONTACT:
        p = para(align=WD_ALIGN_PARAGRAPH.CENTER)
        for i, (t, u) in enumerate(line):
            if i: run(p, '  |  ', size=fs - 0.5)
            link(p, t, u, fs - 0.5) if u else run(p, t, size=fs - 0.5)

    heading('Summary')
    p = para(align=WD_ALIGN_PARAGRAPH.JUSTIFY); rich(p, SUMMARY[v])
    heading('Skills')
    for label, items in skills_for(cfg):
        p = para(); p.paragraph_format.space_after = Pt(1.5); run(p, label + ': ', bold=True); run(p, items)
    heading('Experience')
    dated(JOB['title'], JOB['org'], JOB['dates'])
    bullet(pick(JOB['lead'], v))
    for gi, g in enumerate(JOB['groups']):
        p = para(3, keep=True); p.paragraph_format.space_after = Pt(1)
        run(p, g['name'], bold=True, color=NAVY); run(p, '  |  ' + g['stack'], italic=True, size=fs - 0.5, color=GREY)
        for b in bullets_for(cfg, gi, g): bullet(pick(b, v))
    heading('Projects')
    for pr in projects_for(cfg):
        if cfg.get('compact'):
            p = para(3, keep=True, tab=True); run(p, pr['name'], bold=True, size=fs + 0.5); run(p, '  |  ', size=fs - 0.5)
            link(p, pr['link'][0], pr['link'][1], fs - 0.5); run(p, '	' + pr['dates'], bold=True, size=fs, color=NAVY)
        else:
            dated(pr['name'], pr['stack'], pr['dates'], rest_italic=True, space=3)
            p = para(keep=True); link(p, pr['link'][0], pr['link'][1], fs - 0.5)
        bullet(pick(pr, v))
    heading('Education')
    dated(EDUCATION[0], EDUCATION[1], EDUCATION[2])
    p = para(); run(p, EDUCATION[3], italic=True, size=fs - 0.5, color=GREY)
    heading('Achievements & Certifications')
    for a in achievements_for(v): bullet(a)
    for z in doc.settings.element.findall(qn('w:zoom')):
        z.set(qn('w:percent'), '100')
    doc.save(path)


def skills_for(cfg):
    if cfg.get('skills'): return cfg['skills']
    if cfg.get('compact'): return SKILLS_ONEPAGE
    s = list(SKILLS)
    if cfg['cv_skills']: s.insert(2, SKILLS_CV)
    return s


def bullets_for(cfg, gi, g):
    sel = cfg['bullets']
    return g['bullets'] if sel is None else [g['bullets'][i] for i in sel.get(gi, [])]


def projects_for(cfg):
    return [PROJECTS[i] for i in cfg['projects']]


def achievements_for(v):
    return [a[v] for a in ACHIEVEMENTS if v in a] if v == 'onepage' else [a['detailed'] for a in ACHIEVEMENTS]


# ─────────────────────────── HTML ───────────────────────────
def build_html(v, cfg, path):
    e = html.escape
    # keep hyphenated words on one line so PDF text parsers don't read 'cross-encoder' as 'crossencoder'
    nb = lambda x: re.sub(r'\S+-\S+', lambda m: '<span class="nw">' + m.group(0) + '</span>', e(x))
    rich = lambda t: ''.join(f'<b>{nb(s)}</b>' if b else nb(s) for s, b in segs(t))
    out = [f'<h1>{e(NAME)}</h1>', f'<p class="title">{e(cfg.get("title", TITLE))}</p>']
    for line in CONTACT:
        out.append('<p class="contact">' + '  <span class="sep">|</span>  '.join(
            f'<a href="{e(u)}">{e(t)}</a>' if u else e(t) for t, u in line) + '</p>')

    def row(lb, rest, dates, it=False):
        r = f'<span class="it">{e(rest)}</span>' if it else e(rest)
        return f'<p class="row"><span><b>{e(lb)}</b>  <span class="sep">|</span>  {r}</span><span class="date">{e(dates)}</span></p>'

    out.append('<h2>Summary</h2><p class="just">' + rich(SUMMARY[v]) + '</p>')
    out.append('<h2>Skills</h2>' + ''.join(f'<p class="skill"><b>{e(l)}:</b> {e(i)}</p>' for l, i in skills_for(cfg)))
    out.append('<h2>Experience</h2>' + row(JOB['title'], JOB['org'], JOB['dates']) + f'<ul><li>{rich(pick(JOB["lead"], v))}</li></ul>')
    for gi, g in enumerate(JOB['groups']):
        out.append(f'<p class="grp"><b>{e(g["name"])}</b>  <span class="sep">|</span>  <span class="it">{e(g["stack"])}</span></p>')
        out.append('<ul>' + ''.join(f'<li>{rich(pick(b, v))}</li>' for b in bullets_for(cfg, gi, g)) + '</ul>')
    out.append('<h2>Projects</h2>')
    for pr in projects_for(cfg):
        lk = f'<a href="{e(pr["link"][1])}">{e(pr["link"][0])}</a>'
        head = (f'<p class="row"><span><b>{e(pr["name"])}</b>  <span class="sep">|</span>  <span class="plink">{lk}</span>'
                f'</span><span class="date">{e(pr["dates"])}</span></p>') if cfg.get('compact') else             row(pr['name'], pr['stack'], pr['dates'], it=True) + f'<p class="plink">{lk}</p>'
        out.append(f'<div class="proj">{head}<ul><li>{rich(pick(pr, v))}</li></ul></div>')
    out.append('<h2>Education</h2>' + row(*EDUCATION[:3]) + f'<p class="it">{e(EDUCATION[3])}</p>')
    out.append('<h2>Achievements &amp; Certifications</h2><ul>' + ''.join(f'<li>{rich(a)}</li>' for a in achievements_for(v)) + '</ul>')

    top, side, bottom = cfg['margins']; fs = cfg['font']
    css = f"""
@page {{ size: A4; margin: {top*10:.1f}mm {side*10:.1f}mm {bottom*10:.1f}mm; }}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ font-family: Calibri, Carlito, 'Segoe UI', Arial, sans-serif; font-size: {fs}pt; line-height: 1.24; color: #111;
       hyphens: manual; font-variant-ligatures: none; font-feature-settings: 'liga' 0, 'clig' 0; }}
a {{ color: #1F3A5F; text-decoration: none; }}
h1 {{ font-size: 20pt; color: #1F3A5F; text-align: center; letter-spacing: .02em; line-height: 1.1; }}
.title {{ text-align: center; font-weight: 700; font-size: {fs+0.8}pt; color: #444; margin: 2pt 0; }}
.contact {{ text-align: center; font-size: {fs-0.5}pt; }}
.sep {{ color: #888; }}
h2 {{ font-size: {fs+0.5}pt; color: #1F3A5F; text-transform: uppercase; border-bottom: 1px solid #1F3A5F;
     padding-bottom: 1.5pt; margin: 7pt 0 3pt; letter-spacing: .03em; break-after: avoid; }}
.just {{ text-align: justify; }}
.nw {{ white-space: nowrap; }}
.skill {{ margin-bottom: 1.5pt; }}
.row {{ display: flex; justify-content: space-between; align-items: baseline; gap: 12pt; margin-top: 3pt; break-after: avoid; }}
.row > span:first-child b {{ font-size: {fs+0.5}pt; }}
.date {{ font-weight: 700; color: #1F3A5F; white-space: nowrap; }}
.it {{ font-style: italic; color: #444; font-size: {fs-0.5}pt; }}
.grp {{ margin: 3pt 0 1pt; break-after: avoid; }}
.grp b {{ color: #1F3A5F; }}
.proj {{ break-inside: avoid; margin-top: 1pt; }}
.plink {{ font-size: {fs-0.5}pt; }}
ul {{ padding-left: 13pt; margin-top: 1pt; }}
li {{ margin-bottom: 1.6pt; break-inside: avoid; }}
li::marker {{ color: #1F3A5F; }}
"""
    path.write_text(f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Shubham Kulkarni — Software '
                    f'Engineer, AI/ML Resume</title><meta name="author" content="Shubham Kulkarni"><style>{css}</style>'
                    f'</head><body>' + '\n'.join(out) + '</body></html>', encoding='utf-8')


def find_browser():
    for c in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
              r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
              r'C:\Program Files\Google\Chrome\Application\chrome.exe'):
        if os.path.exists(c): return c
    return shutil.which('msedge') or shutil.which('google-chrome') or shutil.which('chromium')


def to_pdf(html_path, pdf_path):
    b = find_browser()
    if not b:
        print('  no Edge/Chrome found, skipped PDF'); return None
    subprocess.run([b, '--headless', '--disable-gpu', '--no-pdf-header-footer', f'--print-to-pdf={pdf_path}',
                    html_path.resolve().as_uri()], check=False, capture_output=True, timeout=120)
    try:
        from pypdf import PdfReader
        return len(PdfReader(str(pdf_path)).pages)
    except Exception:
        return '?'


for v, cfg in VARIANTS.items():
    base = OUT / cfg['file']
    build_docx(v, cfg, base.with_suffix('.docx'))
    build_html(v, cfg, base.with_suffix('.html'))
    pages = to_pdf(base.with_suffix('.html'), base.with_suffix('.pdf'))
    print(f'{v:9} -> {base.name}.docx/.html/.pdf  ({pages} page(s))')
