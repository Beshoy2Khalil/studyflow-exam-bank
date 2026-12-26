/**
 * StudyFlow UI Controller
 * Clean, modular browser UI wired to window.StudyFlowEngine.
 * Author: Beshoy Khalil Hanna (@beshoy2khalil)
 */

'use strict';

/* --------------------------------------------------------------------------
   DOM References & Application State
   -------------------------------------------------------------------------- */

const app = document.querySelector('#app');
const pageTitleEl = document.querySelector('#page-title');
const crumbEl = document.querySelector('#crumb');
const modalEl = document.querySelector('#modal');
const toastEl = document.querySelector('#toast');
const engine = window.StudyFlowEngine;

const PAGE_TITLES = {
  dashboard: ['Keep your study moving.', 'YOUR PREPARATION'],
  subjects: ['Your five active subjects', 'MATERIALS & COVERAGE'],
  questions: ['Question banks', 'SEARCH, REVIEW, ANALYSIS'],
  favorites: ['Saved questions', 'FAVORITES'],
  practice: ['Practice with purpose', 'PRACTICE ENGINE'],
  revision: ['Turn mistakes into progress', 'SPACED REVISION'],
  planner: ['A plan that adapts', '21-DAY STUDY PLANNER'],
};

const SOURCE_CATEGORIES = [
  'Original University Questions',
  'Imported From Question Bank 100',
  'Imported From Laravel Final Pack',
  'Imported From Async JS & AJAX Final Exam',
  'Imported From JavaScript Final Exam Practice',
  'Imported From CET214 Final Exam Trainer',
  'Web Lecture Focus Questions',
  'AI-Generated Questions From University Materials',
  'Additional Questions Inspired by External Research',
];

let currentPage = 'dashboard';
let subjects = [];
let practice = null;
let questionPage = 1;
let toastTimer = null;

/* --------------------------------------------------------------------------
   Helpers: Escaping, Three-Level Highlighting, Toast & Navigation
   -------------------------------------------------------------------------- */

/** Escape HTML special characters before injecting strings into templates. */
function esc(value) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  };
  return String(value ?? '').replace(/[&<>'"]/g, char => map[char]);
}

/** Display a transient toast notification at the bottom of the screen. */
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 3400);
}

/** Normalize highlight phrases into `{ phrase, level }` entries sorted longest-first. */
function highlightEntries(terms = []) {
  return (terms || [])
    .map(term => (typeof term === 'string' ? { phrase: term, level: 'secondary' } : term))
    .filter(term => term && term.phrase)
    .sort((a, b) => b.phrase.length - a.phrase.length);
}

/** Highlight clue key terms inside prompt text with primary/secondary/contextual styling. */
function highlightedText(value, terms = []) {
  const safe = esc(value);
  const entries = highlightEntries(terms);
  if (!entries.length) return safe;

  const toPattern = phrase =>
    phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const pattern = entries.map(entry => toPattern(entry.phrase)).join('|');

  return safe.replace(new RegExp(pattern, 'gi'), match => {
    const entry = entries.find(item => new RegExp(toPattern(item.phrase), 'i').test(match));
    const level = entry?.level || 'secondary';
    return `<mark class="keyword-highlight ${level}">${match}</mark>`;
  });
}

function keyTermsHTML(question) {
  const terms = question.highlights?.length ? question.highlights : question.key_terms || [];
  if (!terms.length) return '';

  const badges = terms
    .map(term => {
      const level = typeof term === 'string' ? 'secondary' : term.level || 'secondary';
      const label = typeof term === 'string' ? term : term.phrase;
      return `<span class="key-term ${level}">${esc(label)}</span>`;
    })
    .join('');

  return `
    <div class="key-terms">
      <span>Key clue:</span>
      ${badges}
    </div>
  `;
}

/** Switch active page and synchronize desktop + mobile navigation bars. */
function setPage(page) {
  currentPage = page;
  document.querySelectorAll('.nav[data-page]').forEach(button => {
    button.classList.toggle('active', button.dataset.page === page);
  });

  const [heading, breadcrumb] = PAGE_TITLES[page] || PAGE_TITLES.dashboard;
  pageTitleEl.textContent = heading;
  crumbEl.textContent = breadcrumb;
  render();
}

/* --------------------------------------------------------------------------
   Dashboard View
   -------------------------------------------------------------------------- */

function taskHTML(task) {
  const subjectSuffix = task.subject_name ? ` · ${esc(task.subject_name)}` : '';
  return `
    <label class="task ${task.completed ? 'done' : ''}">
      <input type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTask(${task.id})">
      <span>
        <span class="task-title">${esc(task.title)}</span>
        <span class="task-detail">${esc(task.due_date)} · ${task.estimated_minutes || '?'} min${subjectSuffix}</span>
      </span>
    </label>
  `;
}

async function renderDashboard() {
  const [data, quality] = await Promise.all([engine.dashboard(), engine.quality()]);
  const totals = data.totals;
  const coverage = data.coverage || [];
  const weakTopics = data.weak_topics || [];
  const reviseCount = totals.incorrect + totals.uncertain;

  const subjectsHtml = data.subjects
    .map(
      subject => `
        <div class="subject-row">
          <div>
            <b>${esc(subject.name)}</b>
            <small>${subject.questions} questions · ${subject.attempted} attempted</small>
          </div>
          <div class="bar">
            <span style="width:${subject.completion}%"></span>
          </div>
          <b class="right">${subject.completion}%</b>
        </div>
      `
    )
    .join('');

  const todayTasksHtml = data.today_tasks.length
    ? data.today_tasks.map(taskHTML).join('')
    : '<div class="empty">No plan yet. Open Study Planner to create a realistic plan from your question counts.</div>';

  const coverageRowsHtml = coverage
    .map(item => {
      const pct = item.questions ? Math.round((100 * item.analyzed) / item.questions) : 0;
      return `
        <div class="coverage-row">
          <div>
            <b>${esc(item.name)}</b>
            <small>${item.topics || 0} topics · ${item.analyzed || 0}/${item.questions || 0} analyzed · ${item.review_queue || 0} need review</small>
          </div>
          <div class="bar"><span style="width:${pct}%"></span></div>
        </div>
      `;
    })
    .join('');

  const coverageHTML = `
    <section class="card coverage-card">
      <h2>Curriculum analysis coverage</h2>
      <p>All five subjects use the same analysis pipeline: topics, keywords, difficulty, cognitive skill, and review confidence.</p>
      ${coverageRowsHtml}
    </section>
  `;

  const weakHTML = weakTopics.length
    ? `
      <section class="card weak-card">
        <h2>Weak topics to revise</h2>
        ${weakTopics
          .map(
            item => `
              <div class="weak-row">
                <div>
                  <b>${esc(item.name)}</b>
                  <small>${esc(item.topic)}</small>
                </div>
                <span class="danger-text">${item.total} flagged</span>
              </div>
            `
          )
          .join('')}
      </section>
    `
    : '';

  const qualityHTML = `
    <section class="card quality-card">
      <h2>Question quality control</h2>
      <div class="quality-grid">
        <span><b>${quality.analyzed_questions}/${quality.total_questions}</b> analyzed</span>
        <span><b>${quality.missing_answers}</b> missing answers</span>
        <span><b>${quality.unverified_questions || 0}</b> unverified answers</span>
        <span><b>${quality.needs_review_questions || 0}</b> needs review</span>
        <span><b>${quality.verified_questions || 0}</b> verified answers</span>
        <span><b>${quality.similarity_links ?? quality.near_duplicate_links}</b> classified relations</span>
      </div>
    </section>
  `;

  app.innerHTML = `
    <div class="metrics">
      <div class="metric">
        <div class="label">AVAILABLE QUESTIONS</div>
        <div class="value">${totals.questions}</div>
        <div class="note">from processed sources</div>
      </div>
      <div class="metric">
        <div class="label">COMPLETION</div>
        <div class="value">${totals.completion}%</div>
        <div class="note">${totals.attempted} answered</div>
      </div>
      <div class="metric">
        <div class="label">TO REVISE</div>
        <div class="value ${totals.incorrect ? 'danger-text' : ''}">${reviseCount}</div>
        <div class="note">incorrect or uncertain</div>
      </div>
      <div class="metric">
        <div class="label">DUE NOW</div>
        <div class="value ${data.revision_due ? 'warning' : ''}">${data.revision_due}</div>
        <div class="note">spaced review tasks</div>
      </div>
      <div class="metric">
        <div class="label">FINAL EXAM</div>
        <div class="value">${data.countdown === null ? '—' : data.countdown}</div>
        <div class="note">${data.exam_date ? `days to ${esc(data.exam_date)}` : 'set a date to begin'}</div>
      </div>
    </div>

    <div class="grid-2">
      <section class="card">
        <h2>Progress by subject</h2>
        ${subjectsHtml}
      </section>
      <section class="card">
        <h2>Today’s targets</h2>
        ${todayTasksHtml}
        <div style="margin-top:15px">
          <button class="primary" onclick="setPage('practice')">Start a practice session</button>
        </div>
      </section>
    </div>

    ${coverageHTML}
    ${weakHTML}
    ${qualityHTML}
  `;
}

/* --------------------------------------------------------------------------
   Subjects View
   -------------------------------------------------------------------------- */

async function renderSubjects() {
  subjects = await engine.listSubjects();
  const cardsHtml = subjects
    .map(
      subject => `
        <article class="card subject-card">
          <div class="code">${esc(subject.code)}</div>
          <h2>${esc(subject.name)}</h2>
          <p>${subject.question_count} processed questions across ${subject.lecture_count || subject.lectures.length} study sources.</p>
          <div class="actions">
            <button class="primary" onclick="openPractice('${subject.code}')">Practice</button>
            <button class="small" onclick="openQuestions('${subject.code}')">Browse bank</button>
          </div>
        </article>
      `
    )
    .join('');

  app.innerHTML = `<div class="cards">${cardsHtml}</div>`;
}

/* --------------------------------------------------------------------------
   Question Banks Browser, Analysis Panel, Favorites & Related Questions
   -------------------------------------------------------------------------- */

function filtersHTML() {
  const subjectOptions = subjects
    .map(subject => `<option value="${subject.code}">${esc(subject.name)}</option>`)
    .join('');
  const categoryOptions = SOURCE_CATEGORIES
    .map(category => `<option>${esc(category)}</option>`)
    .join('');

  return `
    <div class="filters">
      <input id="filter-query" placeholder="Search question, answer, or keyword">
      <input id="filter-topic" placeholder="Topic or subtopic">
      <select id="filter-subject">
        <option value="">All subjects</option>
        ${subjectOptions}
      </select>
      <select id="filter-difficulty">
        <option value="">Any difficulty</option>
        <option value="easy">Easy</option>
        <option value="medium">Medium</option>
        <option value="hard">Hard</option>
      </select>
      <select id="filter-type">
        <option value="">Any type</option>
        <option value="multiple_choice">MCQ</option>
        <option value="true_false">True / False</option>
        <option value="short_answer">Short answer</option>
        <option value="fill_in_the_blank">Fill in the blank</option>
        <option value="scenarios">Scenario</option>
        <option value="problem_solving">Problem solving</option>
      </select>
      <select id="filter-skill">
        <option value="">Any cognitive skill</option>
        <option>Understanding</option>
        <option>Application</option>
        <option>Analysis</option>
        <option>Problem Solving</option>
      </select>
      <select id="filter-review">
        <option value="">Any review status</option>
        <option value="verified">Verified</option>
        <option value="needs_review">Needs review</option>
        <option value="manual_review">Manual review</option>
      </select>
      <select id="filter-category">
        <option value="">All question sources</option>
        ${categoryOptions}
      </select>
      <select id="filter-status">
        <option value="">Any status</option>
        <option value="not_attempted">Not attempted</option>
        <option value="incorrect">Incorrect</option>
        <option value="uncertain">Uncertain</option>
        <option value="correct">Correct</option>
      </select>
      <button class="small" onclick="questionPage=1;loadQuestions()">Apply filters</button>
    </div>
  `;
}

function analysisHTML(question) {
  const analysis = question.analysis || {};
  const confidence = analysis.confidence_score == null
    ? '—'
    : `${Math.round(Number(analysis.confidence_score) * 100)}%`;
  const status = question.answer_status || 'unverified';
  const statusLabel = status === 'verified'
    ? 'Verified'
    : status === 'needs_review'
      ? 'Needs Review'
      : 'Unverified';
  const keywords = (question.keywords || analysis.keywords || [])
    .map(term => `<span class="key-term">${esc(term)}</span>`)
    .join('');

  return `
    <details class="analysis-panel">
      <summary>Question analysis</summary>
      <div class="analysis-grid">
        <span><b>Topic</b>${esc(analysis.topic || question.topic || 'General')}</span>
        <span><b>Subtopic</b>${esc(analysis.subtopic || 'Core concepts')}</span>
        <span><b>Skill</b>${esc(analysis.cognitive_skill || 'Understanding')}</span>
        <span><b>Difficulty</b>${esc(analysis.difficulty || question.difficulty || 'medium')}</span>
        <span><b>Confidence</b>${confidence}</span>
        <span><b>Answer status</b><span class="review-status ${status}">${statusLabel}</span></span>
      </div>
      <p class="analysis-objective"><b>Learning objective:</b> ${esc(analysis.learning_objective || '')}</p>
      <div class="key-terms">
        <span>Keywords:</span>
        ${keywords || '<span class="muted">No keywords</span>'}
      </div>
      <div class="analysis-actions">
        <button class="small" onclick="setQuestionReview(${question.id}, 'verified')">Mark verified</button>
        <button class="small" onclick="setQuestionReview(${question.id}, 'needs_review')">Needs review</button>
        <button class="small" onclick="setQuestionReview(${question.id}, 'unverified')">Unverified</button>
        <button class="small" onclick="toggleRelated(${question.id})">Show related questions</button>
      </div>
      <div id="related-${question.id}" class="related-list"></div>
    </details>
  `;
}

function questionHTML(question) {
  const terms = question.highlights?.length ? question.highlights : question.key_terms;
  const verified = question.answer_verified === true;
  const status = question.answer_status || 'unverified';
  const statusLabel = verified
    ? ''
    : `<span class="review-status ${status}">${status === 'needs_review' ? 'Needs Review' : 'Unverified'}</span>`;

  // Choices and answers are never keyword-highlighted to avoid giving away cues.
  const choicesHtml = (question.choices || [])
    .map(choice => `<li dir="auto">${esc(choice)}</li>`)
    .join('');

  const answerBox = verified
    ? `<b>Answer:</b> ${esc(question.correct_answer || '')}<br><br>${esc(question.explanation || '')}`
    : '<div class="answer-unverified">Answer hidden — this question requires manual review before its key can be shown.</div>';

  return `
    <article class="question-item ${verified ? '' : 'needs-review-question'}">
      <div class="question-meta">
        <span class="pill">${esc(question.subject_name || '')}</span>
        <span class="pill">${esc(question.difficulty || 'medium')}</span>
        <span class="pill">${esc(question.question_type || '')}</span>
        ${statusLabel}
        <button
          class="small favorite-button ${question.is_favorite ? 'is-favorite' : ''}"
          onclick="toggleFavorite(${question.id})"
        >
          ${question.is_favorite ? '★ Saved' : '☆ Save'}
        </button>
      </div>
      <div class="question-text" dir="auto">${highlightedText(question.question_text, terms)}</div>
      ${keyTermsHTML(question)}
      ${choicesHtml ? `<ol type="A">${choicesHtml}</ol>` : ''}
      ${analysisHTML(question)}
      <details>
        <summary>${verified ? 'Show answer and explanation' : 'Answer requires review'}</summary>
        <div class="answer" dir="auto">${answerBox}</div>
      </details>
    </article>
  `;
}

async function renderQuestions() {
  if (!subjects.length) subjects = await engine.listSubjects();
  questionPage = 1;
  app.innerHTML = `
    ${filtersHTML()}
    <div id="question-results">
      <div class="loading">Loading questions…</div>
    </div>
  `;
  await loadQuestions();
}

async function loadQuestions(forceSubject) {
  if (forceSubject) questionPage = 1;

  const subject = forceSubject || document.querySelector('#filter-subject')?.value || '';
  const category = document.querySelector('#filter-category')?.value || '';
  const status = document.querySelector('#filter-status')?.value || '';
  const queryText = document.querySelector('#filter-query')?.value || '';
  const topic = document.querySelector('#filter-topic')?.value || '';
  const difficulty = document.querySelector('#filter-difficulty')?.value || '';
  const questionType = document.querySelector('#filter-type')?.value || '';
  const skill = document.querySelector('#filter-skill')?.value || '';
  const review = document.querySelector('#filter-review')?.value || '';

  const data = await engine.listQuestions({
    subject,
    source_category: category,
    status,
    query: queryText,
    topic,
    difficulty,
    question_type: questionType,
    cognitive_skill: skill,
    review_status: review,
    page: questionPage,
    limit: 40,
  });

  const root = document.querySelector('#question-results');
  const start = data.total ? (data.page - 1) * data.limit + 1 : 0;
  const end = Math.min(data.page * data.limit, data.total);
  const totalPages = Math.max(1, Math.ceil(data.total / data.limit));
  const itemsHtml = data.items.length
    ? data.items.map(questionHTML).join('')
    : '<div class="empty">No questions match these filters.</div>';

  root.innerHTML = `
    <p class="muted">Showing ${start}–${end} of ${data.total} questions.</p>
    ${itemsHtml}
    <div class="filters" style="justify-content:space-between;margin-top:15px">
      <button class="small" ${data.page <= 1 ? 'disabled' : ''} onclick="changeQuestionPage(-1)">
        Previous page
      </button>
      <span class="muted">Page ${data.page} of ${totalPages}</span>
      <button class="small" ${data.page * data.limit >= data.total ? 'disabled' : ''} onclick="changeQuestionPage(1)">
        Next page
      </button>
    </div>
  `;
}

function changeQuestionPage(offset) {
  questionPage = Math.max(1, questionPage + offset);
  loadQuestions();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function toggleFavorite(questionId) {
  await engine.toggleFavorite(questionId);
  if (currentPage === 'favorites') renderFavorites();
  else loadQuestions();
}

async function setQuestionReview(questionId, status) {
  const notes = prompt('Optional review note:', '') ?? '';
  await engine.reviewQuestion(questionId, {
    answer_status: status,
    reviewer: 'local reviewer',
    notes,
  });
  toast(status === 'verified' ? 'Answer marked verified' : `Answer status: ${status}`);
  if (currentPage === 'questions') loadQuestions();
  else render();
}

async function toggleRelated(questionId) {
  const root = document.querySelector(`#related-${questionId}`);
  if (!root) return;
  if (root.dataset.loaded === '1') {
    root.classList.toggle('hidden');
    return;
  }

  const related = await engine.relatedQuestions(questionId);
  root.dataset.loaded = '1';
  root.innerHTML = related.length
    ? related
        .map(item => {
          const terms = item.highlights?.length ? item.highlights : item.key_terms;
          return `
            <div class="related-item">
              <b>${esc(item.subject_name)}</b>
              <span dir="auto">${highlightedText(item.question_text, terms)}</span>
            </div>
          `;
        })
        .join('')
    : '<div class="muted">No closely related questions found.</div>';
}

/* --------------------------------------------------------------------------
   Favorites View
   -------------------------------------------------------------------------- */

async function renderFavorites() {
  const data = await engine.favorites();
  const listHtml = data.length
    ? data.map(questionHTML).join('')
    : '<div class="empty">No saved questions yet. Use ☆ Save in the question bank.</div>';

  app.innerHTML = `
    <section class="card">
      <h2>Saved questions</h2>
      <p>Questions you marked for focused revision.</p>
      <div style="margin-top:18px">${listHtml}</div>
    </section>
  `;
}

/* --------------------------------------------------------------------------
   Practice & Exam Engine View
   -------------------------------------------------------------------------- */

async function renderPractice() {
  if (!subjects.length) subjects = await engine.listSubjects();
  practice = null;

  const sessions = await engine.practiceSessions();
  const sessionCardsHtml = sessions
    .map(session => {
      const stoppedAt = Math.min(session.resume_index + 1, Math.max(1, session.question_count));
      const subtitle = session.completed
        ? 'مكتملة'
        : `${session.answered_count} مجاب عنها من ${session.question_count} · متوقفة عند السؤال ${stoppedAt}`;
      const resumeBtn = session.completed
        ? ''
        : `<button class="small" onclick="resumePractice('${session.session_id}')">استكمال</button>`;

      return `
        <div class="session-card">
          <div>
            <b>${esc(session.subject_name)}</b>
            <small>${subtitle}</small>
          </div>
          <div class="session-actions">
            ${resumeBtn}
            <button class="small danger" onclick="deletePracticeSession('${session.session_id}')">حذف</button>
          </div>
        </div>
      `;
    })
    .join('');

  const sessionsSection = sessions.length
    ? `
      <section class="card session-list" dir="rtl">
        <h2>الجلسات المحفوظة</h2>
        ${sessionCardsHtml}
      </section>
    `
    : '';

  const subjectOptions = subjects
    .map(subject => `<option value="${subject.code}">${esc(subject.name)}</option>`)
    .join('');

  app.innerHTML = `
    <div class="practice-shell card" dir="rtl">
      <h2>تدريب وامتحانات</h2>
      <p>
        الجلسة تبدأ تلقائيًا بكل أسئلة المادة، مع وضع الأسئلة المؤكدة أولًا والأسئلة التي تحتاج مراجعة في النهاية.
        الوضع الأول يجمع التدريب والامتحان: الإجابة والـ highlight يظهران، والاختيار يتحول للأخضر أو الأحمر فورًا.
        الوضع الثاني يعرض الأخطاء والشك فقط. الترتيب له خياران فقط: من آخر مصدر إلى أول مصدر، أو عشوائي.
      </p>
      <div class="filters" style="margin-top:18px">
        <select id="practice-subject">
          <option value="">كل المواد</option>
          ${subjectOptions}
        </select>
        <select id="practice-mode">
          <option value="practice">تدريب / امتحان</option>
          <option value="mistakes_exam">الأخطاء والشك فقط</option>
        </select>
        <select id="practice-order">
          <option value="descending">من آخر مصدر إلى أوله</option>
          <option value="random">عشوائي</option>
        </select>
        <button class="primary" onclick="startPractice()">ابدأ الجلسة</button>
      </div>
    </div>
    <div id="practice-area"></div>
    ${sessionsSection}
  `;
}

function preparePractice(data) {
  practice = {
    ...data,
    index: Math.min(Number(data.resume_index || 0), Math.max(0, data.questions.length - 1)),
    answers: Object.fromEntries(
      Object.entries(data.answers || {}).map(([key, value]) => [Number(key), value])
    ),
    selectedChoiceIndexes: {},
    evaluated: {},
    correctAnswers: {},
    lastEvaluation: null,
  };

  practice.questions.forEach(question => {
    const saved = practice.answers[question.id];
    if (saved && question.choices) {
      const index = question.choices.findIndex(choice => String(choice) === String(saved));
      if (index >= 0) practice.selectedChoiceIndexes[question.id] = index;
    }
  });

  drawPractice();
}

async function startPractice(subject = '') {
  const mode = document.querySelector('#practice-mode').value;
  const selectedSubject = subject || document.querySelector('#practice-subject').value;
  const sortOrder = document.querySelector('#practice-order').value;

  const data = await engine.practiceStart({
    subject: selectedSubject,
    mode,
    count: 10000,
    sort_order: sortOrder,
  });

  if (!data.questions.length) {
    const emptyMsg = mode === 'mistakes_exam'
      ? 'مفيش أسئلة غلط أو غير مؤكدة محفوظة حتى الآن.'
      : 'لا توجد أسئلة لهذا الاختيار.';
    document.querySelector('#practice-area').innerHTML = `<div class="empty">${emptyMsg}</div>`;
    return;
  }

  preparePractice(data);
}

async function resumePractice(sessionId) {
  const data = await engine.practiceResume(sessionId);
  preparePractice(data);
}

async function deletePracticeSession(sessionId) {
  if (!confirm('حذف هذه الجلسة؟')) return;
  await engine.practiceSessionDelete(sessionId);
  toast('تم حذف الجلسة');
  renderPractice();
}

function currentAnswers() {
  return Object.entries(practice.answers)
    .filter(([, answer]) => String(answer || '').trim())
    .map(([questionId, answer]) => ({
      question_id: Number(questionId),
      answer,
      status: '',
    }));
}

function persistPracticeProgress() {
  if (!practice?.session_id) return;
  engine.practiceProgress({
    session_id: practice.session_id,
    resume_index: practice.index,
    answers: practice.answers,
  }).catch(() => {});
}

function selectedResult(question) {
  if (!question.answer_verified) return null;
  if (Object.prototype.hasOwnProperty.call(practice.evaluated, question.id)) {
    return practice.evaluated[question.id];
  }
  if (practice.mode === 'mistakes_exam') return null;

  const answer = practice.answers[question.id];
  if (!answer || !question.correct_answer) return null;
  return String(answer).toLowerCase() === String(question.correct_answer).toLowerCase();
}

function drawPractice() {
  const question = practice.questions[practice.index];
  const saved = practice.answers[question.id] || '';
  const selectedIndex = practice.selectedChoiceIndexes[question.id];
  const result = selectedResult(question);
  const correctAnswer = practice.correctAnswers[question.id] || question.correct_answer || '';
  const terms = question.highlights?.length ? question.highlights : question.key_terms;

  const answeredTotal = Object.keys(practice.answers).filter(
    key => String(practice.answers[key] || '').trim()
  ).length;
  const progressPercent = ((practice.index + 1) / practice.questions.length) * 100;

  const reviewLabel = question.answer_verified
    ? ''
    : `<span class="review-status ${question.answer_status || 'unverified'}">${question.answer_status === 'needs_review' ? 'Needs Review' : 'Unverified'}</span>`;

  // Choices are rendered with plain escaping (no highlight spans on choices).
  const choicesHtml = (question.choices || [])
    .map((choice, index) => {
      const isSelected = selectedIndex === index;
      const isCorrect = result !== null && String(choice) === String(correctAnswer);
      const isWrong = result !== null && isSelected && !isCorrect;
      const stateClass = isCorrect ? 'correct' : isWrong ? 'incorrect' : isSelected ? 'selected' : '';

      return `
        <button
          class="choice ${stateClass}"
          dir="auto"
          data-question-id="${question.id}"
          data-choice-index="${index}"
          data-answer="${esc(choice)}"
        >
          ${esc(choice)}
        </button>
      `;
    })
    .join('');

  const feedbackHtml = result === true
    ? '<div class="choice-feedback good" dir="rtl">إجابة صحيحة</div>'
    : result === false
      ? '<div class="choice-feedback bad" dir="rtl">إجابة غير صحيحة — راجع الاختيار الأخضر.</div>'
      : !question.answer_verified
        ? '<div class="choice-feedback neutral" dir="rtl">الإجابة غير مؤكدة؛ أتمم المراجعة اليدوية أولًا.</div>'
        : '';

  const summaryHtml = practice.lastEvaluation
    ? `<div class="practice-summary" dir="rtl">التقييم حتى الآن: ${practice.lastEvaluation.score} صحيحة من ${practice.lastEvaluation.answered} مجاب عنها.</div>`
    : '';

  const answerBoxHtml = choicesHtml || `
    <textarea
      id="short-answer"
      dir="auto"
      placeholder="اكتب إجابتك للمراجعة الذاتية…"
      oninput="captureShortAnswer()"
    >${esc(saved)}</textarea>
  `;

  const nextOrFinishBtn = practice.index < practice.questions.length - 1
    ? '<button class="primary" onclick="movePractice(1)">Next question</button>'
    : '<button class="primary" onclick="finishPractice()">إنهاء الجلسة</button>';

  const earlyFinishHtml = practice.index < practice.questions.length - 1
    ? '<div style="margin-top:10px;text-align:end"><button class="small" onclick="finishPractice()">إنهاء وحفظ الجلسة الآن</button></div>'
    : '';

  app.querySelector('#practice-area').innerHTML = `
    <div class="practice-shell">
      <div class="practice-top">
        <span
          class="progress-label"
          title="اضغط للانتقال إلى رقم سؤال محدد"
          onclick="openJumpQuestionModal()"
        >
          QUESTION ${practice.index + 1} OF ${practice.questions.length} · ${answeredTotal} answered
        </span>
        <span class="pill">${esc(question.difficulty)}</span>
      </div>
      <div class="bar"><span style="width:${progressPercent}%"></span></div>

      <article class="card question-card ${question.answer_verified ? '' : 'needs-review-question'}">
        <div class="question-meta">${esc(question.subject_name || '')}${reviewLabel}</div>
        <h2 dir="auto">${highlightedText(question.question_text, terms)}</h2>
        ${keyTermsHTML(question)}
        ${answerBoxHtml}
        ${feedbackHtml}
        ${summaryHtml}
        <div class="practice-actions">
          <button class="small" ${practice.index ? '' : 'disabled'} onclick="movePractice(-1)">Previous</button>
          <button class="small" onclick="evaluatePractice()">تقييم اللي اتحل</button>
          ${nextOrFinishBtn}
        </div>
        ${earlyFinishHtml}
      </article>
    </div>
  `;
}

function openJumpQuestionModal() {
  if (!practice) return;
  modalEl.innerHTML = `
    <div class="modal-box" dir="rtl">
      <h2>الانتقال إلى سؤال</h2>
      <p class="muted">أدخل رقم السؤال من 1 إلى ${practice.questions.length}</p>
      <input id="jump-num" type="number" min="1" max="${practice.questions.length}" value="${practice.index + 1}">
      <div class="modal-actions">
        <button class="small" onclick="closeModal()">إلغاء</button>
        <button class="primary" onclick="confirmJumpQuestion()">انتقال</button>
      </div>
    </div>
  `;
  modalEl.classList.remove('hidden');
}

function confirmJumpQuestion() {
  const num = Number(document.querySelector('#jump-num')?.value);
  if (!practice || Number.isNaN(num)) {
    closeModal();
    return;
  }
  captureShortAnswer();
  practice.index = Math.max(0, Math.min(practice.questions.length - 1, Math.floor(num) - 1));
  closeModal();
  persistPracticeProgress();
  drawPractice();
}

async function chooseAnswer(id, value, index) {
  practice.answers[id] = value;
  practice.selectedChoiceIndexes[id] = index;
  drawPractice();
  persistPracticeProgress();
}

function captureShortAnswer() {
  const field = document.querySelector('#short-answer');
  if (!field || !practice) return;
  practice.answers[practice.questions[practice.index].id] = field.value;
  persistPracticeProgress();
}

function movePractice(direction) {
  captureShortAnswer();
  practice.index = Math.max(0, Math.min(practice.questions.length - 1, practice.index + direction));
  persistPracticeProgress();
  drawPractice();
}

async function evaluatePractice() {
  captureShortAnswer();
  const answers = currentAnswers();
  if (!answers.length) {
    toast('حل سؤالًا واحدًا على الأقل ثم اضغط تقييم');
    return;
  }

  const result = await engine.practiceEvaluate({
    session_id: practice.session_id,
    resume_index: practice.index,
    answers,
  });

  practice.lastEvaluation = result;
  result.results.forEach(item => {
    practice.evaluated[item.question_id] = item.is_correct;
    practice.correctAnswers[item.question_id] = item.correct_answer;
  });

  persistPracticeProgress();
  drawPractice();
  toast(`التقييم: ${result.score} صحيحة من ${result.answered}`);
}

async function finishPractice() {
  captureShortAnswer();
  const answers = currentAnswers();
  if (!answers.length) {
    toast('حل سؤالًا واحدًا على الأقل ثم اضغط إنهاء');
    return;
  }

  const result = await engine.practiceSubmit({
    session_id: practice.session_id,
    resume_index: practice.index,
    answers,
  });

  const manualCount = practice.questions.filter(q => q.question_type === 'short_answer').length;
  const manualNote = manualCount
    ? ` ${manualCount} short-answer response(s) need your manual self-review.`
    : '';

  app.querySelector('#practice-area').innerHTML = `
    <div class="practice-shell card">
      <h2>Session saved</h2>
      <div class="result ${result.score === result.answered ? '' : 'bad'}">
        ${result.score} objectively matched answers out of ${result.answered}.${manualNote}
      </div>
      <p style="margin-top:15px">Incorrect and uncertain questions were scheduled for revision.</p>
      <button class="primary" style="margin-top:17px" onclick="setPage('revision')">
        Open revision queue
      </button>
    </div>
  `;
}

/* --------------------------------------------------------------------------
   Spaced Revision & Study Planner Views
   -------------------------------------------------------------------------- */

async function renderRevision() {
  const data = await engine.revision();
  const itemsHtml = data.length
    ? data
        .map(question => {
          const terms = question.highlights?.length ? question.highlights : question.key_terms;
          const answer = question.answer_verified
            ? `<b>${esc(question.correct_answer || '')}</b><br><br>${esc(question.explanation || '')}`
            : '<div class="answer-unverified">Answer hidden — complete manual review before relying on this key.</div>';

          return `
            <article class="question-item ${question.answer_verified ? '' : 'needs-review-question'}">
              <div class="question-meta">
                Due ${esc(question.due_date)} · ${esc(question.reason)} · ${esc(question.subject_name)}
              </div>
              <div class="question-text" dir="auto">
                ${highlightedText(question.question_text, terms)}
              </div>
              ${keyTermsHTML(question)}
              <details>
                <summary>${question.answer_verified ? 'Review answer' : 'Answer requires review'}</summary>
                <div class="answer" dir="auto">${answer}</div>
              </details>
            </article>
          `;
        })
        .join('')
    : '<div class="empty">Your revision queue is clear.</div>';

  app.innerHTML = `
    <section class="card">
      <h2>Revision queue</h2>
      <p>Questions appear after an incorrect or uncertain attempt.</p>
      <div style="margin-top:18px">${itemsHtml}</div>
    </section>
  `;
}

async function renderPlanner() {
  const data = await engine.planner();
  const preferences = data.preferences || {};
  const defaultDate = preferences.start_date || new Date().toISOString().slice(0, 10);
  const tasksHtml = data.tasks.length
    ? data.tasks.map(taskHTML).join('')
    : '<div class="empty">Generate a plan to begin.</div>';

  app.innerHTML = `
    <section class="card">
      <h2>Editable adaptive study plan</h2>
      <p>The generator distributes work across the real question-bank volume.</p>
      <div class="filters" style="margin-top:16px">
        <input type="date" id="plan-start" value="${esc(defaultDate)}">
        <select id="plan-days">
          <option value="21">21 days</option>
          <option value="14">14 days</option>
          <option value="30">30 days</option>
        </select>
        <select id="plan-hours">
          <option value="2">2 hours / day</option>
          <option value="1">1 hour / day</option>
          <option value="3">3 hours / day</option>
          <option value="4">4 hours / day</option>
        </select>
        <button class="primary" onclick="generatePlan()">Generate / rebalance plan</button>
      </div>
    </section>
    <section class="card" style="margin-top:18px">
      <h2>Scheduled tasks</h2>
      <div id="task-list">${tasksHtml}</div>
    </section>
  `;

  document.querySelector('#plan-days').value = String(preferences.days || 21);
  document.querySelector('#plan-hours').value = String(preferences.hours_per_day || 2);
}

async function generatePlan() {
  await engine.plannerGenerate({
    start_date: document.querySelector('#plan-start').value,
    days: +document.querySelector('#plan-days').value,
    hours_per_day: +document.querySelector('#plan-hours').value,
  });
  toast('Study plan generated');
  renderPlanner();
}

async function toggleTask(id) {
  await engine.plannerToggle(id);
  if (currentPage === 'dashboard') renderDashboard();
  else renderPlanner();
}

/* --------------------------------------------------------------------------
   Quick Cross-Page Navigation & Header Modals (Backup / Exam Date)
   -------------------------------------------------------------------------- */

function openPractice(code) {
  setPage('practice');
  setTimeout(() => {
    const select = document.querySelector('#practice-subject');
    if (select) select.value = code;
  }, 30);
}

function openQuestions(code) {
  setPage('questions');
  setTimeout(() => {
    const select = document.querySelector('#filter-subject');
    if (select) {
      select.value = code;
      loadQuestions(code);
    }
  }, 50);
}

async function render() {
  try {
    if (currentPage === 'dashboard') return await renderDashboard();
    if (currentPage === 'subjects') return await renderSubjects();
    if (currentPage === 'questions') return await renderQuestions();
    if (currentPage === 'favorites') return await renderFavorites();
    if (currentPage === 'practice') return await renderPractice();
    if (currentPage === 'revision') return await renderRevision();
    if (currentPage === 'planner') return await renderPlanner();
  } catch (error) {
    app.innerHTML = `
      <div class="empty">
        <b>Could not load StudyFlow data.</b>
        <br><br>
        ${esc(error.message)}
      </div>
    `;
  }
}

function closeModal() {
  modalEl.classList.add('hidden');
}

async function downloadBackupFile() {
  const json = await engine.exportBackup();
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  link.href = url;
  link.download = `studyflow-backup-${stamp}.json`;
  link.click();
  URL.revokeObjectURL(url);
  closeModal();
  toast('Backup downloaded');
}

async function restoreBackupFile() {
  const input = document.querySelector('#restore-file');
  const file = input?.files?.[0];
  if (!file) {
    toast('Choose a backup JSON file first');
    return;
  }

  try {
    const text = await file.text();
    await engine.importBackup(text);
    closeModal();
    toast('Backup restored');
    render();
  } catch (error) {
    toast(error.message);
  }
}

async function saveExamDate() {
  await engine.setExamDate(document.querySelector('#exam-date').value || null);
  closeModal();
  toast('Exam date saved');
  if (currentPage === 'dashboard') renderDashboard();
}

/* --------------------------------------------------------------------------
   Event Listeners & Bootstrapping
   -------------------------------------------------------------------------- */

document.querySelectorAll('#navigation, #mobile-navigation').forEach(navEl => {
  navEl.addEventListener('click', event => {
    const button = event.target.closest('.nav[data-page]');
    if (button) setPage(button.dataset.page);
  });
});

app.addEventListener('click', event => {
  const choice = event.target.closest('.choice[data-answer]');
  if (!choice) return;
  chooseAnswer(
    Number(choice.dataset.questionId),
    choice.dataset.answer,
    Number(choice.dataset.choiceIndex)
  );
});

document.querySelector('#backup').addEventListener('click', () => {
  modalEl.innerHTML = `
    <div class="modal-box">
      <h2>Backup &amp; Restore progress</h2>
      <p class="muted">
        All attempts, saved sessions, revision schedule, favorites, reviews, and planner tasks
        are stored locally in your browser. Export a JSON backup file or restore one from another device.
      </p>
      <input type="file" id="restore-file" accept=".json,application/json" style="margin-top:12px">
      <div class="modal-actions">
        <button class="small" onclick="closeModal()">Close</button>
        <button class="small" onclick="restoreBackupFile()">Restore file</button>
        <button class="primary" onclick="downloadBackupFile()">Download backup</button>
      </div>
    </div>
  `;
  modalEl.classList.remove('hidden');
});

document.querySelector('#set-exam').addEventListener('click', async () => {
  modalEl.innerHTML = `
    <div class="modal-box">
      <h2>Set final-exam date</h2>
      <p class="muted">The countdown uses this local date.</p>
      <input id="exam-date" type="date">
      <div class="modal-actions">
        <button class="small" onclick="closeModal()">Cancel</button>
        <button class="primary" onclick="saveExamDate()">Save date</button>
      </div>
    </div>
  `;
  modalEl.classList.remove('hidden');

  try {
    const settings = await engine.getSettings();
    document.querySelector('#exam-date').value = settings.exam_date || '';
  } catch (_) {}
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

render();
