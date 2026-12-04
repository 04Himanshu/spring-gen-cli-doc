# Spring-Gen CLI Documentation Website

Static HTML, CSS, and JavaScript documentation site for **Spring-Gen CLI (`v0.1.0`)**, pre-configured for zero-build deployment.

## Project Structure

```text
spring-gen-cli-doc/
├── index.html                        # Main documentation page (SEO, OG tags, deferred JS, non-blocking fonts)
├── css/
│   └── styles.css                    # Responsive layout, dark/light themes, code & table styling
├── js/
│   └── main.js                       # Theme toggle, OS tabs, copy buttons, command builder, search & scroll-spy
├── assets/
│   └── favicon.svg                   # SVG site icon
├── .github/
│   └── workflows/
│       └── deploy-pages.yml          # GitHub Pages auto-deploy workflow
├── _headers                          # Cache & security headers (Netlify / Cloudflare Pages)
├── vercel.json                       # Cache & security headers (Vercel)
├── robots.txt                        # Crawler rules
├── .nojekyll                         # Bypass Jekyll processing on GitHub Pages
├── implementation-plan.md            # Implementation plan for the spring-gen CLI
└── README.md
```

## Local Preview

Open `index.html` directly in a browser, or serve the folder with any static file server:

```powershell
# Python 3
python -m http.server 8080

# Node.js
npx serve .
```

Then visit `http://localhost:8080`.

## Deployment

- **GitHub Pages:** Push to `main` and enable **Settings → Pages → Source: GitHub Actions**. The included `.github/workflows/deploy-pages.yml` deploys automatically.
- **Netlify / Cloudflare Pages:** Connect the repository with publish directory `.` (no build command needed); `_headers` is applied automatically.
- **Vercel:** Import the repository with framework preset **Other**; `vercel.json` is applied automatically.
