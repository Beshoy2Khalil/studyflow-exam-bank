# StudyFlow · بنك أسئلة ومراجعة الفاينال (7,419 سؤالاً)

> **تطبيق ويب مجاني (PWA) يعمل على الموبايل والكمبيوتر بدون سيرفر وبدون تسجيل دخول — مصمم خصيصًا لطلاب الجامعة للاستعداد لامتحانات الفاينال في 5 مواد أساسية.**

### افتح الموقع وابدأ المذاكرة فورًا:
**Live Web App:** **[https://beshoy2khalil.github.io/studyflow-exam-bank/](https://beshoy2khalil.github.io/studyflow-exam-bank/)**

*(لا تحتاج لتحميل الكود أو تثبيت أي برامج — افتح الرابط من متصفح الموبايل أو الكمبيوتر مباشرة، ويمكنك إضافته لشاشة الموبايل الرئيسية **Add to Home Screen** ليعمل **Offline** بالكامل بدون إنترنت.)*

---

## ما هو StudyFlow؟ (What is StudyFlow?)

**StudyFlow** هو منصة تدريب ومراجعة ذكية تجمع **7,419 سؤالاً** مستخرجة ومحققة من المحاضرات، السكاشن/المعامل (Labs)، وبنوك الأسئلة الجامعية، مع محرك اختبارات تفاعلي ومراجعة متباعدة (Spaced Revision) وخطة مذاكرة متكيفة.

### لماذا StudyFlow مختلف عن ملفات الـ PDF العادية؟
- **خصوصية كاملة لكل طالب:** كل شخص يفتح الرابط تُحفظ إجاباته، جلساته، أخطاؤه، وخطته **على جهازه فقط** داخل المتصفح (`IndexedDB`) — لن يختلط تقدمك بتقدم أي طالب آخر.
- **يعمل Offline على الموبايل والكمبيوتر:** بمجرد فتح الموقع مرة واحدة، يقوم Service Worker (`sw.js`) بحفظ التطبيق والأسئلة لتكمل مذاكرتك حتى بدون إنترنت.
- **تظليل الكلمات المفتاحية (`Key Clue`):** يبرز الكلمات المفتاحية داخل السؤال بالإنجليزية والعربية لمساعدتك على التركيز دون كشف الإجابة.
- **دعم العربية والإنجليزية تلقائيًا (`RTL / LTR`):** الأسئلة والاختيارات العربية والإنجليزية تُعرض باتجاه قراءة طبيعي ومريح على الشاشات الصغيرة والكبيرة.

---

## المواد المغطاة وتفاصيل الأسئلة (**7,419 سؤالاً**)

يغطي الموقع **99 مصدرًا دراسيًا** (محاضرات، معامل، مراجع، وبنوك أسئلة) موزعة على **5 مواد رئيسية**:

| الكود | المادة (Subject) | المصادر | MCQ | صح/خطأ | مقالي / أخرى | الإجمالي | أبرز الموضوعات |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `OS` | **Operating Systems** | 24 | 554 | 433 | 523 | **1,510** | Processes, Threads, CPU Scheduling, Synchronization, Deadlocks, Memory Management, Labs |
| `WEB` | **Web Programming** | 23 | 928 | 481 | 604 | **2,013** | HTML/CSS, JavaScript, Async JS & AJAX, PHP, Laravel MVC (`CET214`), Routes & Controllers |
| `NET` | **Network Advanced** | 26 | 659 | 458 | 569 | **1,686** | Routing, Switching, Protocols, Network Architecture, Network Security, Labs & Question Bank |
| `CYBER` | **Cyber Information Security** | 15 | 791 | 490 | 617 | **1,898** | Security Foundations, Cyber Kill Chain, Threat Sources, Network Threats, Labs |
| `SUST` | **Sustainability for Entrepreneurship** | 11 | 155 | 28 | 129 | **312** | Sustainable Value Creation, LCA, Circular Economy, Business Models & Scenarios |
| **Total** | **5 Core Subjects** | **99** | **3,087** | **1,890** | **2,442** | **7,419** | **تغطية شاملة للمحاضرات والمعامل وبنوك الأسئلة** |

### توزيع مصادر الأسئلة داخل البنك
| مصدر الأسئلة | عدد الأسئلة |
| :--- | ---: |
| `AI-Generated Questions From University Materials` (أسئلة مستخرجة من كل صفحة/شريحة بالمحاضرات والمعامل) | 4,862 |
| `Imported From Question Bank 100` (بنك أسئلة 100 للخمس مواد) | 1,584 |
| `Imported From CET214 Final Exam Trainer` (تدريب فاينال PHP / Laravel MVC) | 259 |
| `Imported From Laravel Final Pack` (بنك واختبارات Laravel النهائية) | 213 |
| `Original University Questions` (أسئلة الجامعة الأصلية) | 194 |
| `Additional Questions Inspired by External Research` (أسئلة مدعومة بمراجع خارجية) | 98 |
| `Imported From JavaScript Final Exam Practice` (امتحانات JavaScript النهائية) | 77 |
| `Imported From Async JS & AJAX Final Exam` (اختبار Async JS & AJAX) | 76 |
| `Web Lecture Focus Questions` (أسئلة مركزة من محاضرات الويب) | 56 |

---

## دليل الاستخدام السريع للطلاب (How to Use)

1. **Overview (نظرة عامة):**
   - تعرض لك إجمالي الأسئلة، نسبة الإنجاز، عدد الأسئلة التي تحتاج مراجعة، المهام المستحقة اليوم، والعد التنازلي ليوم الامتحان (يمكنك ضبطه من زر **Set exam date**).
2. **My Subjects (موادي):**
   - استعرض الـ 5 مواد وابدأ التدريب على أي مادة بضغطة واحدة أو تصفح بنك الأسئلة الخاص بها.
3. **Question Banks (بنوك الأسئلة):**
   - تصفية متقدمة حسب **المادة**، **مصدر الأسئلة**، أو **الحالة** (`Not attempted`, `Incorrect`, `Uncertain`, `Correct`) مع إظهار الإجابة الصحيحة والشرح عند الطلب.
4. **Practice Exam (محرك التدريب والامتحانات):**
   - **وضع التدريب / الامتحان (`practice`):** يظلل الاختيار فورًا بالأخضر إذا كان صحيحًا أو بالأحمر مع إظهار الإجابة الصحيحة إذا كان خاطئًا.
   - **وضع الأخطاء والشك فقط (`mistakes_exam`):** يعرض فقط الأسئلة التي أخطأت فيها أو غير المؤكدة، ويُخفي الإجابة والشرح حتى تضغط **"تقييم اللي اتحل"** أو **"إنهاء الجلسة"**.
   - **خيارا الترتيب:** من آخر مصدر/محاضرة إلى أولها (`descending`) مع الحفاظ على ترتيب الأسئلة داخل كل ملف، أو عشوائي (`random`).
   - **استكمال الجلسات والانتقال السريع:** يتم حفظ إجاباتك وموضعك تلقائيًا بعد كل سؤال، ويمكنك الضغط على رقم السؤال (`QUESTION X OF Y`) للانتقال فورًا لأي رقم سؤال.
5. **Mistakes & Revision (الأخطاء والمراجعة المتباعدة):**
   - أي سؤال تخطئ فيه أو تتركه للمراجعة الذاتية يُجدول تلقائيًا للمراجعة بعد **يوم واحد** و**3 أيام**، ويختفي من القائمة بمجرد حله بشكل صحيح.
6. **Study Planner (مخطط المذاكرة):**
   - أنشئ خطة مذاكرة متوازنة لمدة **14 أو 21 أو 30 يومًا** حسب عدد ساعاتك اليومية وحجم أسئلة كل مادة.
7. **Backup / Restore (النسخ الاحتياطي):**
   - يمكنك تحميل ملف `.json` لتقدمك من زر **Backup / Restore** في الأعلى واستعادته على أي جهاز آخر (من اللابتوب للموبايل أو العكس).

---

## للمطورين: البنية البرمجية والتشغيل (Technical Architecture)

تم بناء المشروع بدون أي أدوات بناء معقدة أو Backend — ملفات Static نقية (Clean Code) تعمل مباشرة على GitHub Pages أو محليًا:

```text
studyflow-exam-bank/
├── index.html               # App shell, SEO meta tags, Open Graph, JSON-LD & layout
├── manifest.json            # PWA manifest for installing on mobile Home Screen
├── sw.js                    # Service Worker for offline caching
├── robots.txt               # Search engine crawling configuration
├── sitemap.xml              # Sitemap for Google indexing
├── .nojekyll                # Disables Jekyll processing on GitHub Pages
├── README.md                # Project documentation
├── icons/
│   └── icon.svg             # Vector app icon
├── data/
│   └── question-bank.js     # All 7,419 questions + subjects + precomputed key_terms
└── assets/
    ├── engine.js            # Client-side query, sorting, exam, revision & planner engine (IndexedDB)
    ├── app.js               # Clean UI rendering & event handlers
    └── style.css            # Responsive desktop & mobile dark theme
```

### التشغيل المحلي أو النشر على GitHub Pages
- **محليًا:** افتح `index.html` مباشرة في أي متصفح (Chrome / Edge / Safari) وسيعمل فورًا بدون سيرفر.
- **على GitHub Pages:** ارفع الملفات إلى فرع `main`، ثم من **Settings → Pages** اختر **Source: Deploy from a branch** → **`main` / `/ (root)`**.

---

## Author & Links

تم تطوير المشروع وإعداده بواسطة **Beshoy Khalil Hanna** (`@beshoy2khalil`):

- **Live App:** https://beshoy2khalil.github.io/studyflow-exam-bank/
- **Repository:** https://github.com/Beshoy2Khalil/studyflow-exam-bank
- **LinkedIn:** https://www.linkedin.com/in/beshoykhalil/
- **GitHub:** https://github.com/Beshoy2Khalil
- **Dev.to:** https://dev.to/beshoy2khalil

`#Beshoy_Khalil_Cyber` `#Beshoy_Khalil_Hanna` `#Beshoy_Khalil_Hanna_Cyber`
