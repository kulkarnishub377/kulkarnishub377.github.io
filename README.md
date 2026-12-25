<div align="center">

# shubhamkulkarni.me

Personal portfolio of **Shubham Kulkarni**, Software Engineer (AI/ML) building real-time computer vision on edge hardware.

<a href="https://shubhamkulkarni.me"><img src="https://img.shields.io/badge/Live%20site-shubhamkulkarni.me-1f6feb?style=for-the-badge&logo=googlechrome&logoColor=white"/></a>
<a href="https://shubhamkulkarni.me/Asset/Shubham_Kulkarni_Resume.pdf"><img src="https://img.shields.io/badge/R%C3%A9sum%C3%A9-PDF-238636?style=for-the-badge&logo=adobeacrobatreader&logoColor=white"/></a>
<a href="https://github.com/kulkarnishub377"><img src="https://img.shields.io/badge/GitHub-kulkarnishub377-181717?style=for-the-badge&logo=github&logoColor=white"/></a>

</div>

### What's on the site

| Page | What it covers |
|---|---|
| [Home](https://shubhamkulkarni.me) | Profile, key numbers, experience, projects, skills, awards, contact form |
| [VIDES case study](https://shubhamkulkarni.me/work/vides.html) | ANPR traffic enforcement: 50,000+ vehicles a day, 12 cameras on one GPU, screenshots and evidence |
| [VIDS case study](https://shubhamkulkarni.me/work/vids.html) | Video incident detection for highways: 11 incidents seen by wide overview cameras |
| [TMCS case study](https://shubhamkulkarni.me/work/tmcs.html) | NHAI ATMS-aligned incident detection on existing PTZ cameras |
| [Blog](https://shubhamkulkarni.me/blog/index.html) | 25+ write-ups on computer vision, edge AI, RAG, agents and side projects |

### Built with

Plain **HTML, CSS and vanilla JavaScript**: no framework and no build step. Hosted on **GitHub Pages** with a custom domain.

- **Font:** Archivo (Google Fonts)
- **Contact form:** FormSubmit
- **Discoverability:** `sitemap.xml`, `robots.txt`, JSON-LD structured data, Open Graph tags, and `llms.txt` / `llms-full.txt` for AI assistants

### Project structure

```text
index.html          home page
work/               case studies (VIDES, VIDS, TMCS)
blog/               articles, blog index, blog styles and scripts
css/ · js/          site styles and scripts
Asset/              résumé PDF, images, case-study screenshots
brand/              résumé generator (make_resume.py) and LinkedIn banner
llms.txt            site summary for AI assistants
sitemap.xml · robots.txt · CNAME · 404.html · 500.html
```

### Run locally

```sh
git clone https://github.com/kulkarnishub377/kulkarnishub377.github.io.git
cd kulkarnishub377.github.io
python -m http.server 8000     # then open http://localhost:8000
```

Opening `index.html` directly also works, but a local server keeps relative links and the blog pages behaving as they do live.

### Contact

**Shubham Kulkarni** · [kulkarnishub377@gmail.com](mailto:kulkarnishub377@gmail.com) · [LinkedIn](https://www.linkedin.com/in/shubhkulk21/) · [GitHub](https://github.com/kulkarnishub377)

### License

MIT. See [LICENSE](LICENSE).
