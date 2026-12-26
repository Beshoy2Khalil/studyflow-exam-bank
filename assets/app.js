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
  questions: ['Question banks', 'FILTER, REVIEW, PRACTICE'],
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
   Helpers: Escaping, Highlighting, Toast & Navigation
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

/** Highlight clue key terms inside plain text without altering HTML safety. */
function highlightedText(value, terms = []) {
  const safe = esc(value);
  const usefulTerms = [...new Set((terms || []).filter(Boolean))].sort(
    (a, b) => b.length - a.length
  );
  if (!usefulTerms.length) return safe;

  const pattern = usefulTerms
    .map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'))
    .join('|');
  return safe.replace(
    new RegExp(pattern, 'gi'),
    match => `<mark class="keyword-highlight">${match}</mark>`
  );
}

function keyTermsHTML(question) {
  const terms = question.key_terms || [];
  if (!terms.length) return '';

  const badges = terms.map(term => `<span class="key-term">${esc(term)}</span>`).join('');
  return `
    <div class="key-terms">
      <span>Key clue:</span>
      ${badges}
    </div>
  `;
}

function answerHighlight(value, terms = []) {
  const fallback = 'No answer key was detected — manual review required.';
  return `<mark class="answer-highlight">${highlightedText(value || fallback, terms)}</mark>`;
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
  const data = await engine.dashboard();
  const totals = data.totals;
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
   Question Banks Browser View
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
      <select id="filter-subject">
        <option value="">All subjects</option>
        ${subjectOptions}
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

function questionHTML(question) {
  const choicesHtml = (question.choices || [])
    .map(choice => {
      const isCorrect = String(choice) === String(question.correct_answer || '');
      const text = isCorrect
        ? answerHighlight(choice, question.key_terms)
        : highlightedText(choice, question.key_terms);
      return `
        <li dir="auto" class="${isCorrect ? 'correct-option' : ''}">
          ${isCorrect ? '✓ ' : ''}${text}
        </li>
      `;
    })
    .join('');

  return `
    <article class="question-item">
      <div class="question-meta">${esc(question.subject_name || '')}</div>
      <div class="question-text" dir="auto">${highlightedText(question.question_text, question.key_terms)}</div>
      ${keyTermsHTML(question)}
      ${choicesHtml ? `<ol type="A">${choicesHtml}</ol>` : ''}
      <details>
        <summary>Show answer and explanation</summary>
        <div class="answer" dir="auto">
          <b>Answer:</b> ${answerHighlight(question.correct_answer, question.key_terms)}
          <br><br>
          ${esc(question.explanation || '')}
        </div>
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

  const data = await engine.listQuestions({
    subject,
    source_category: category,
    status,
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
        الجلسة تبدأ تلقائيًا بكل أسئلة المادة. الوضع الأول يجمع التدريب والامتحان:
        الإجابة والـ highlight يظهران، والاختيار يتحول للأخضر أو الأحمر فورًا.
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
  const answeredTotal = Object.keys(practice.answers).filter(
    key => String(practice.answers[key] || '').trim()
  ).length;
  const progressPercent = ((practice.index + 1) / practice.questions.length) * 100;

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
          ${highlightedText(choice, question.key_terms)}
        </button>
      `;
    })
    .join('');

  const feedbackHtml = result === true
    ? '<div class="choice-feedback good" dir="rtl">إجابة صحيحة</div>'
    : result === false
      ? '<div class="choice-feedback bad" dir="rtl">إجابة غير صحيحة — راجع الإجابة المظللة بالأخضر.</div>'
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

      <article class="card question-card">
        <div class="question-meta">${esc(question.subject_name || '')}</div>
        <h2 dir="auto">${highlightedText(question.question_text, question.key_terms)}</h2>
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
        .map(
          question => `
            <article class="question-item">
              <div class="question-meta">
                Due ${esc(question.due_date)} · ${esc(question.reason)} · ${esc(question.subject_name)}
              </div>
              <div class="question-text" dir="auto">
                ${highlightedText(question.question_text, question.key_terms)}
              </div>
              ${keyTermsHTML(question)}
              <details>
                <summary>Review answer</summary>
                <div class="answer" dir="auto">
                  <b>${answerHighlight(question.correct_answer || 'Manual review', question.key_terms)}</b>
                  <br><br>
                  ${esc(question.explanation || '')}
                </div>
              </details>
            </article>
          `
        )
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
        All attempts, saved sessions, revision schedule, and planner tasks are stored locally
        in your browser. Export a JSON backup file or restore one from another device.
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
