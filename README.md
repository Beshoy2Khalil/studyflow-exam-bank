# StudyFlow · Final Exam Prep & Question Bank (PWA)

An offline-capable, zero-backend web application (**PWA**) for final exam preparation built with clean, modular vanilla JavaScript, responsive CSS, and client-side `IndexedDB` persistence.

Built to work **immediately** whether opened locally (`index.html`) or hosted directly on **GitHub Pages** — every visitor gets their own personal progress, saved sessions, spaced revision schedule, and adaptive study planner stored safely in their browser.

---

## Subjects & Question Bank Coverage (**7,419 Total Questions**)

| Code | Subject | Covered Tracks & Topics | Questions |
| :--- | :--- | :--- | ---: |
| `OS` | **Operating Systems** | Processes, CPU Scheduling, Memory, Synchronization, Deadlocks, Labs | **1,510** |
| `WEB` | **Web Programming** | HTML/CSS, JavaScript, Async JS & AJAX, PHP, Laravel MVC (CET214) | **2,013** |
| `NET` | **Network Advanced** | Routing, Switching, Protocols, Network Security, Labs & Question Bank | **1,686** |
| `CYBER` | **Cyber Information Security** | Cyber Kill Chain, Threat Sources, Network Threats, Cryptography, Labs | **1,898** |
| `SUST` | **Sustainability for Entrepreneurship** | Sustainable Business Models, LCA, Circular Economy, Case Scenarios | **312** |
| **Total** | **5 Core University Subjects** | **Lectures, Labs, Question Banks & External References** | **7,419** |

---

## Core Features

- **Smart Keyword Clues (`key_terms`):** Highlights relevant terms in both English and Arabic prompts without leaking the answer.
- **Dual Exam Modes:**
  - **Practice / Exam Mode:** Instant green/red visual feedback and answer highlighting.
  - **Mistakes & Uncertain Only (`mistakes_exam`):** Hides answers and explanations until you evaluate or submit.
- **Source-Ordered & Random Sessions:** Study from the latest lecture/source down to the first (`descending`) preserving unit order within each PDF, or shuffle randomly.
- **Auto-Save & Resume:** Progress is saved automatically in `IndexedDB` so you can pause and resume sessions anytime or jump to any question number.
- **Spaced Revision Queue:** Automatically schedules incorrect or uncertain answers for **1-day** and **3-day** review, clearing them once answered correctly.
- **Adaptive Study Planner:** Generates a balanced 14, 21, or 30-day plan weighted by subject question volume.
- **Backup & Restore:** Export your entire study progress to a portable `.json` file and restore it on any device.
- **Mobile & Offline PWA:** Responsive mobile bottom navigation bar + Service Worker caching (`sw.js`) for offline use.

---

## Clean Project Structure

```text
studyflow-web/
├── index.html               # App shell, SEO meta tags, JSON-LD & layout
├── manifest.json            # PWA manifest for mobile Home Screen install
├── sw.js                    # Service Worker for offline caching
├── robots.txt               # Search engine crawling configuration
├── sitemap.xml              # Sitemap for Google indexing
├── .nojekyll                # Disables Jekyll processing on GitHub Pages
├── README.md                # Documentation
├── icons/
│   └── icon.svg             # App icon
├── data/
│   └── question-bank.js     # 7,419 questions + precomputed key_terms
└── assets/
    ├── engine.js            # Pure client-side query, exam, revision & planner engine
    ├── app.js               # Clean UI rendering & event handlers
    └── style.css            # Responsive desktop & mobile dark theme
```

---

## Deploy on GitHub Pages (Manual or Git)

1. Create a **Public** repository on GitHub (`studyflow-exam-bank`) with **Add README** set to **Off**.
2. Upload all files and folders inside `studyflow-web/` to the repository root (`https://github.com/Beshoy2Khalil/studyflow-exam-bank`).
3. Go to **Settings → Pages → Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)`
4. Save and open your live URL: `https://beshoy2khalil.github.io/studyflow-exam-bank/`

---

## Author

**Beshoy Khalil Hanna** (`@beshoy2khalil`)

- **Repository:** https://github.com/Beshoy2Khalil/studyflow-exam-bank
- **Live Site (GitHub Pages):** https://beshoy2khalil.github.io/studyflow-exam-bank/
- **LinkedIn:** https://www.linkedin.com/in/beshoykhalil/
- **GitHub:** https://github.com/Beshoy2Khalil
- **Dev.to:** https://dev.to/beshoy2khalil

`#Beshoy_Khalil_Cyber` `#Beshoy_Khalil_Hanna` `#Beshoy_Khalil_Hanna_Cyber`
