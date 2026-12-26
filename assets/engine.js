/**
 * StudyFlow Client-Side Offline Engine
 * Ports server.py query, semantic analysis, trust boundary, exam, revision,
 * quality control, favorites, and planner algorithms 1:1 using IndexedDB.
 * Author: Beshoy Khalil Hanna (@beshoy2khalil)
 */
(function (global) {
  'use strict';

  const IDB_NAME = 'studyflow_client_db';
  const IDB_VERSION = 1;
  const IDB_STORE = 'state';
  const STATE_KEY = 'user_state_v1';
  const LS_FALLBACK_KEY = 'studyflow_user_state_v1';

  function defaultUserState() {
    return {
      settings: { exam_date: null, planner_preferences: {} },
      latestAttempts: {},
      sessions: [],
      revisionSchedule: [],
      plannerTasks: [],
      favorites: {},
      reviews: {},
      nextRevisionId: 1,
      nextPlannerId: 1,
    };
  }

  function normalizeUserState(raw) {
    const base = defaultUserState();
    return {
      settings: raw.settings && typeof raw.settings === 'object'
        ? {
            exam_date: raw.settings.exam_date || null,
            planner_preferences: raw.settings.planner_preferences || {},
          }
        : base.settings,
      latestAttempts: raw.latestAttempts && typeof raw.latestAttempts === 'object' ? raw.latestAttempts : {},
      sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
      revisionSchedule: Array.isArray(raw.revisionSchedule) ? raw.revisionSchedule : [],
      plannerTasks: Array.isArray(raw.plannerTasks) ? raw.plannerTasks : [],
      favorites: raw.favorites && typeof raw.favorites === 'object' ? raw.favorites : {},
      reviews: raw.reviews && typeof raw.reviews === 'object' ? raw.reviews : {},
      nextRevisionId: Number(raw.nextRevisionId) || 1,
      nextPlannerId: Number(raw.nextPlannerId) || 1,
    };
  }

  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = global.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
    });
  }

  async function loadUserState() {
    try {
      const db = await openIdb();
      const data = await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(STATE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (data && typeof data === 'object') return normalizeUserState(data);
    } catch (_) {}

    try {
      const raw = global.localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) return normalizeUserState(JSON.parse(raw));
    } catch (_) {}
    return defaultUserState();
  }

  async function saveUserState(state) {
    try {
      const db = await openIdb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(state, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return;
    } catch (_) {}

    try {
      global.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatIsoDate(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function todayIso(offsetDays = 0) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    return formatIsoDate(d);
  }

  function nowStamp() {
    const d = new Date();
    return `${formatIsoDate(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  }

  function parseLocalDate(isoStr) {
    const parts = String(isoStr || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function generateUuid() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function naturalPathTokens(value) {
    return String(value || '').split(/(\d+)/).map(part => {
      if (part !== '' && /^\d+$/.test(part)) return { num: true, val: Number(part) };
      return { num: false, val: part.toLowerCase() };
    });
  }

  function compareNaturalPath(a, b) {
    const ta = naturalPathTokens(a);
    const tb = naturalPathTokens(b);
    const len = Math.min(ta.length, tb.length);
    for (let i = 0; i < len; i++) {
      const x = ta[i];
      const y = tb[i];
      if (x.num && y.num) {
        if (x.val !== y.val) return x.val - y.val;
      } else if (!x.num && !y.num) {
        if (x.val < y.val) return -1;
        if (x.val > y.val) return 1;
      } else {
        return x.num ? -1 : 1;
      }
    }
    return ta.length - tb.length;
  }

  function sourceFamily(kindOrder) {
    const kind = String(kindOrder || '').toLowerCase();
    if (kind.startsWith('lecture') || kind === 'question_bank') return 0;
    if (kind === 'lab') return 1;
    return 2;
  }

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Mirrors `order_session_records` in `app/server.py`:
   * verified questions are placed first; unverified/needs-review questions
   * stay grouped at the end for both descending and random orderings.
   */
  function orderSessionRecords(records, sortOrder, getAnswerStatus) {
    const statusOf = getAnswerStatus || (rec => rec.answer_status || 'unverified');
    const isVerified = rec => statusOf(rec) === 'verified';

    if (sortOrder === 'random') {
      const trusted = records.filter(isVerified);
      const review = records.filter(rec => !isVerified(rec));
      shuffleInPlace(trusted);
      shuffleInPlace(review);
      return trusted.concat(review);
    }

    const copy = records.slice().sort((a, b) => {
      if (a.subject_id !== b.subject_id) return a.subject_id - b.subject_id;
      const fa = sourceFamily(a.source_kind_order);
      const fb = sourceFamily(b.source_kind_order);
      if (fa !== fb) return fa - fb;
      const np = compareNaturalPath(a.source_order, b.source_order);
      if (np !== 0) return np;
      if ((a.source_unit || 0) !== (b.source_unit || 0)) return (a.source_unit || 0) - (b.source_unit || 0);
      return a.id - b.id;
    });

    let ordered = copy;
    if (sortOrder === 'descending') {
      const groups = [];
      for (const rec of copy) {
        const prev = groups.length ? groups[groups.length - 1][0] : null;
        const sameGroup = prev &&
          prev.subject_id === rec.subject_id &&
          sourceFamily(prev.source_kind_order) === sourceFamily(rec.source_kind_order) &&
          compareNaturalPath(prev.source_order, rec.source_order) === 0;
        if (sameGroup) groups[groups.length - 1].push(rec);
        else groups.push([rec]);
      }
      groups.reverse();
      ordered = groups.flat();
    }

    const trusted = ordered.filter(isVerified);
    const review = ordered.filter(rec => !isVerified(rec));
    return trusted.concat(review);
  }

  class StudyFlowEngine {
    constructor() {
      this.subjects = [];
      this.questions = [];
      this.baseQuality = {};
      this.coverage = [];
      this.questionById = new Map();
      this.subjectByCode = new Map();
      this.state = defaultUserState();
      this._initPromise = null;
    }

    async init() {
      if (this._initPromise) return this._initPromise;
      this._initPromise = (async () => {
        const userStatePromise = loadUserState();
        let bank = global.STUDYFLOW_BANK;
        if (!bank) {
          const bankResponse = await fetch('./data/question-bank.json', { cache: 'no-cache' });
          if (!bankResponse.ok) {
            throw new Error(`Failed to load question bank (${bankResponse.status})`);
          }
          bank = await bankResponse.json();
        }
        const userState = await userStatePromise;
        this.subjects = bank.subjects || [];
        this.baseQuality = bank.quality || {};
        this.coverage = bank.coverage || [];
        this.questions = bank.questions || [];
        this.questionById = new Map(this.questions.map(q => [q.id, q]));
        this.subjectByCode = new Map(this.subjects.map(s => [s.code, s]));
        this.state = userState;
        return this;
      })();
      return this._initPromise;
    }

    async _persist() {
      await saveUserState(this.state);
    }

    _latestAttempt(questionId) {
      return this.state.latestAttempts[String(questionId)] || null;
    }

    _effectiveAnswerStatus(q) {
      const override = this.state.reviews[String(q.id)];
      if (override && override.answer_status) return override.answer_status;
      return q.answer_status || 'unverified';
    }

    _decorateQuestion(q) {
      const attempt = this._latestAttempt(q.id);
      const answerStatus = this._effectiveAnswerStatus(q);
      const answerVerified = answerStatus === 'verified';

      const decorated = {
        ...q,
        answer_status: answerStatus,
        answer_verified: answerVerified,
        is_favorite: Boolean(this.state.favorites[String(q.id)]),
        current_status: attempt ? attempt.status : null,
        last_is_correct: attempt ? attempt.is_correct : null,
      };

      // Match server.py trust boundary: withhold unverified answer keys and explanations.
      if (!answerVerified) {
        decorated.correct_answer = null;
        decorated.explanation = null;
      }
      return decorated;
    }

    _filterQuestions(filters = {}) {
      const subject = filters.subject || '';
      const lecture = filters.lecture ? Number(filters.lecture) : null;
      const topic = (filters.topic || '').trim().toLowerCase();
      const sourceCategory = filters.source_category || '';
      const difficulty = filters.difficulty || '';
      const questionType = filters.question_type || '';
      const cognitiveSkill = filters.cognitive_skill || '';
      const reviewStatus = filters.review_status || '';
      const favoriteOnly = String(filters.favorite || '') === '1';
      const queryText = (filters.query || '').trim().toLowerCase();
      const status = filters.status || '';

      return this.questions.filter(q => {
        if (subject && q.subject_code !== subject) return false;
        if (lecture && q.lecture_id !== lecture) return false;
        if (sourceCategory && q.source_category !== sourceCategory) return false;
        if (questionType && q.question_type !== questionType) return false;

        const analysis = q.analysis || {};
        const effDiff = analysis.difficulty || q.difficulty;
        if (difficulty && effDiff !== difficulty) return false;
        if (cognitiveSkill && analysis.cognitive_skill !== cognitiveSkill) return false;
        if (reviewStatus && analysis.review_status !== reviewStatus) return false;
        if (favoriteOnly && !this.state.favorites[String(q.id)]) return false;

        if (topic) {
          const matchesTopic =
            String(analysis.topic || '').toLowerCase().includes(topic) ||
            String(analysis.subtopic || '').toLowerCase().includes(topic) ||
            String(q.topic || '').toLowerCase().includes(topic);
          if (!matchesTopic) return false;
        }

        if (queryText) {
          const verified = this._effectiveAnswerStatus(q) === 'verified';
          const matchesText =
            String(q.question_text || '').toLowerCase().includes(queryText) ||
            (verified && String(q.correct_answer || '').toLowerCase().includes(queryText)) ||
            (verified && String(q.explanation || '').toLowerCase().includes(queryText)) ||
            String(q.topic || '').toLowerCase().includes(queryText) ||
            String(analysis.topic || '').toLowerCase().includes(queryText) ||
            String(analysis.subtopic || '').toLowerCase().includes(queryText) ||
            (Array.isArray(q.keywords) && q.keywords.some(k => String(k).toLowerCase().includes(queryText)));
          if (!matchesText) return false;
        }

        if (status) {
          const att = this._latestAttempt(q.id);
          if (status === 'not_attempted' && att !== null) return false;
          if (status !== 'not_attempted' && (!att || att.status !== status)) return false;
        }
        return true;
      });
    }

    async dashboard() {
      await this.init();
      const subjectMap = new Map();
      for (const s of this.subjects) {
        subjectMap.set(s.id, {
          id: s.id,
          name: s.name,
          code: s.code,
          questions: 0,
          attempted: 0,
          incorrect: 0,
          uncertain: 0,
          completion: 0,
        });
      }

      let attempted = 0, correct = 0, incorrect = 0, uncertain = 0;
      const weakTopicMap = new Map();

      for (const q of this.questions) {
        const stat = subjectMap.get(q.subject_id);
        if (stat) stat.questions += 1;
        const att = this._latestAttempt(q.id);
        if (att) {
          attempted += 1;
          if (stat) stat.attempted += 1;
          if (att.status === 'correct') {
            correct += 1;
          } else if (att.status === 'incorrect' || att.status === 'uncertain') {
            if (att.status === 'incorrect') {
              incorrect += 1;
              if (stat) stat.incorrect += 1;
            } else {
              uncertain += 1;
              if (stat) stat.uncertain += 1;
            }

            const topicName = (q.analysis && q.analysis.topic) || q.topic || 'General concepts';
            const wtKey = `${q.subject_id}::${topicName}`;
            let entry = weakTopicMap.get(wtKey);
            if (!entry) {
              entry = {
                code: q.subject_code,
                name: q.subject_name,
                topic: topicName,
                incorrect: 0,
                uncertain: 0,
                total: 0,
              };
              weakTopicMap.set(wtKey, entry);
            }
            if (att.status === 'incorrect') entry.incorrect += 1;
            else entry.uncertain += 1;
            entry.total += 1;
          }
        }
      }

      const subjectStats = Array.from(subjectMap.values()).map(s => ({
        ...s,
        completion: s.questions ? Math.round((100 * s.attempted) / s.questions) : 0,
      }));

      const weakTopics = Array.from(weakTopicMap.values())
        .sort((a, b) => (b.total - a.total) || (b.incorrect - a.incorrect))
        .slice(0, 12);

      const totalQ = this.questions.length;
      const totals = {
        questions: totalQ,
        attempted,
        correct,
        incorrect,
        uncertain,
        remaining: totalQ - attempted,
        completion: totalQ ? Math.round((100 * attempted) / totalQ) : 0,
      };

      const examDate = this.state.settings.exam_date || null;
      let countdown = null;
      if (examDate) {
        const target = parseLocalDate(examDate);
        const today = parseLocalDate(todayIso());
        if (target && today) {
          countdown = Math.round((target - today) / (1000 * 60 * 60 * 24));
        }
      }

      const todayStr = todayIso();
      const revisionDue = this.state.revisionSchedule.filter(
        r => !r.completed_at && r.due_date <= todayStr
      ).length;

      const todayTasks = this.state.plannerTasks
        .filter(t => t.due_date === todayStr)
        .sort((a, b) => (Number(a.completed) - Number(b.completed)) || (b.priority - a.priority));

      return {
        totals,
        subjects: subjectStats,
        exam_date: examDate,
        countdown,
        revision_due: revisionDue,
        today_tasks: todayTasks,
        coverage: this.coverage,
        weak_topics: weakTopics,
      };
    }

    async quality() {
      await this.init();
      let verifiedCount = 0;
      let needsReviewCount = 0;
      let unverifiedCount = 0;
      let trustedAttempted = 0;
      let trustedCorrect = 0;

      for (const q of this.questions) {
        const status = this._effectiveAnswerStatus(q);
        if (status === 'verified') {
          verifiedCount += 1;
          const att = this._latestAttempt(q.id);
          if (att) {
            trustedAttempted += 1;
            if (att.status === 'correct') trustedCorrect += 1;
          }
        } else if (status === 'needs_review') {
          needsReviewCount += 1;
        } else {
          unverifiedCount += 1;
        }
      }

      return {
        ...this.baseQuality,
        verified_questions: verifiedCount,
        needs_review_questions: needsReviewCount,
        unverified_questions: unverifiedCount,
        trusted_attempted: trustedAttempted,
        trusted_correct: trustedCorrect,
        trusted_accuracy: trustedAttempted
          ? Math.round((10000 * trustedCorrect) / trustedAttempted) / 100
          : 0,
      };
    }

    async listSubjects() {
      await this.init();
      const counts = new Map();
      for (const q of this.questions) {
        counts.set(q.subject_id, (counts.get(q.subject_id) || 0) + 1);
      }
      return this.subjects.map(s => ({
        ...s,
        question_count: counts.get(s.id) || 0,
        lectures: new Array(s.lecture_count || 0),
      }));
    }

    async listQuestions(params = {}) {
      await this.init();
      const page = Math.max(1, Number(params.page || 1));
      const limit = Math.min(100, Math.max(1, Number(params.limit || 40)));
      const matching = this._filterQuestions(params);
      matching.sort((a, b) => {
        if (a.source_category < b.source_category) return -1;
        if (a.source_category > b.source_category) return 1;
        return a.id - b.id;
      });
      const offset = (page - 1) * limit;
      const items = matching.slice(offset, offset + limit).map(q => this._decorateQuestion(q));
      return { items, total: matching.length, page, limit };
    }

    async relatedQuestions(questionId, limit = 5) {
      await this.init();
      const q = this.questionById.get(Number(questionId));
      if (!q || !Array.isArray(q.related)) return [];

      const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 10);
      const result = [];
      for (const entry of q.related.slice(0, safeLimit)) {
        const [relId, similarity, relationType] = entry;
        const target = this.questionById.get(Number(relId));
        if (!target) continue;
        const decorated = this._decorateQuestion(target);
        decorated.similarity = similarity;
        decorated.relation_type = relationType;
        result.push(decorated);
      }
      return result;
    }

    async toggleFavorite(questionId) {
      await this.init();
      const qid = Number(questionId);
      if (!this.questionById.has(qid)) throw new Error('Question was not found');
      const key = String(qid);
      let favorite;
      if (this.state.favorites[key]) {
        delete this.state.favorites[key];
        favorite = false;
      } else {
        this.state.favorites[key] = nowStamp();
        favorite = true;
      }
      await this._persist();
      return { question_id: qid, favorite };
    }

    async favorites() {
      await this.init();
      return this.questions
        .filter(q => Boolean(this.state.favorites[String(q.id)]))
        .sort((a, b) => b.id - a.id)
        .map(q => this._decorateQuestion(q));
    }

    async reviewQuestion(questionId, payload = {}) {
      await this.init();
      const qid = Number(questionId);
      if (!this.questionById.has(qid)) throw new Error('Question was not found');

      const status = String(payload.answer_status || '').trim().toLowerCase();
      if (!['verified', 'needs_review', 'unverified'].includes(status)) {
        throw new Error('answer_status must be verified, needs_review, or unverified');
      }
      const reviewer = String(payload.reviewer || 'local reviewer').trim().slice(0, 120);
      const notes = String(payload.notes || '').trim().slice(0, 2000);
      const stamp = nowStamp();

      this.state.reviews[String(qid)] = {
        answer_status: status,
        reviewer,
        notes,
        reviewed_at: stamp,
      };
      await this._persist();
      return { question_id: qid, answer_status: status, reviewer, reviewed_at: stamp };
    }

    async practiceStart(payload = {}) {
      await this.init();
      const count = Math.min(Math.max(Number(payload.count || 10), 1), 10000);
      const mode = payload.mode || 'practice';
      const sortOrder = payload.sort_order === 'random' ? 'random' : 'descending';
      const base = this._filterQuestions(payload);
      const getStatus = rec => this._effectiveAnswerStatus(rec);

      let records;
      if (sortOrder !== 'random') {
        records = mode === 'mistakes_exam'
          ? base.filter(q => {
              const att = this._latestAttempt(q.id);
              return att && (att.status === 'incorrect' || att.status === 'uncertain');
            })
          : base;
        records = orderSessionRecords(records, sortOrder, getStatus).slice(0, count);
      } else if (mode === 'mistakes_exam') {
        const weak = base.filter(q => {
          const att = this._latestAttempt(q.id);
          return att && (att.status === 'incorrect' || att.status === 'uncertain');
        });
        records = orderSessionRecords(weak, 'random', getStatus).slice(0, count);
      } else if (payload.include_mistakes) {
        const weakCount = Math.max(1, Math.round(count * 0.3));
        const weakPool = shuffleInPlace(base.filter(q => {
          const att = this._latestAttempt(q.id);
          return att && (att.status === 'incorrect' || att.status === 'uncertain');
        }));
        const weak = weakPool.slice(0, weakCount);
        const newPool = shuffleInPlace(base.filter(q => !this._latestAttempt(q.id)));
        const selected = weak.concat(newPool.slice(0, Math.max(0, count - weak.length)));
        if (selected.length < count) {
          const used = new Set(selected.map(q => q.id));
          const extra = shuffleInPlace(base.filter(q => !used.has(q.id)));
          selected.push(...extra.slice(0, count - selected.length));
        }
        records = orderSessionRecords(selected, 'random', getStatus);
      } else {
        records = orderSessionRecords(base, 'random', getStatus).slice(0, count);
      }

      const sessionId = generateUuid();
      const stamp = nowStamp();
      const session = {
        id: sessionId,
        mode,
        filters: {
          ...payload,
          sort_order: sortOrder,
          resume_index: 0,
          answers: {},
          updated_at: stamp,
        },
        question_ids: records.map(r => r.id),
        question_count: records.length,
        started_at: stamp,
        completed_at: null,
        score: null,
        answered_count: 0,
      };
      this.state.sessions.unshift(session);
      await this._persist();

      const safe = records.map(q => {
        const item = this._decorateQuestion(q);
        if (mode === 'mistakes_exam') {
          delete item.correct_answer;
          delete item.explanation;
        }
        return item;
      });
      return { session_id: sessionId, mode, sort_order: sortOrder, questions: safe };
    }

    async practiceSessions() {
      await this.init();
      const sorted = this.state.sessions.slice().sort((a, b) => {
        const aDone = a.completed_at ? 1 : 0;
        const bDone = b.completed_at ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return String(b.started_at || '').localeCompare(String(a.started_at || ''));
      }).slice(0, 50);

      return sorted.map(session => {
        const filters = session.filters || {};
        const subjectCode = String(filters.subject || '');
        const subject = subjectCode ? this.subjectByCode.get(subjectCode) : null;
        const answers = filters.answers && typeof filters.answers === 'object' ? filters.answers : {};
        const resumeIndex = Math.max(0, Number(filters.resume_index || 0));
        const qCount = session.question_count || 0;
        return {
          session_id: session.id,
          mode: session.mode,
          subject_code: subjectCode,
          subject_name: subject ? subject.name : 'All subjects',
          question_count: qCount,
          answered_count: session.answered_count || Object.keys(answers).length,
          resume_index: Math.min(resumeIndex, Math.max(0, (qCount || 1) - 1)),
          started_at: session.started_at,
          completed: Boolean(session.completed_at),
        };
      });
    }

    async practiceSessionDelete(sessionId) {
      await this.init();
      const idx = this.state.sessions.findIndex(s => s.id === sessionId);
      if (idx === -1) throw new Error('Practice session was not found');
      this.state.sessions.splice(idx, 1);
      await this._persist();
      return { ok: true, deleted_session_id: sessionId };
    }

    async practiceResume(sessionId) {
      await this.init();
      const session = this.state.sessions.find(s => s.id === sessionId);
      if (!session) throw new Error('Practice session was not found');
      if (session.completed_at) throw new Error('This practice session is already finished');

      const filters = session.filters || {};
      const answers = filters.answers && typeof filters.answers === 'object' ? filters.answers : {};
      const mode = session.mode;
      const safe = [];
      for (const qid of session.question_ids || []) {
        const q = this.questionById.get(qid);
        if (!q) continue;
        const item = this._decorateQuestion(q);
        if (mode === 'mistakes_exam') {
          delete item.correct_answer;
          delete item.explanation;
        }
        safe.push(item);
      }

      const resumeIndex = Math.min(
        Math.max(0, Number(filters.resume_index || 0)),
        Math.max(0, safe.length - 1)
      );
      return {
        session_id: sessionId,
        mode,
        sort_order: filters.sort_order || 'descending',
        questions: safe,
        answers,
        resume_index: resumeIndex,
      };
    }

    async practiceProgress(payload = {}) {
      await this.init();
      const session = this.state.sessions.find(s => s.id === payload.session_id);
      if (!session) throw new Error('Practice session was not found');
      if (session.completed_at) throw new Error('This practice session is already finished');

      const filters = session.filters || (session.filters = {});
      const answers = filters.answers && typeof filters.answers === 'object'
        ? filters.answers
        : (filters.answers = {});
      const incoming = payload.answers || {};
      for (const [k, v] of Object.entries(incoming)) {
        answers[String(k)] = String(v || '');
      }
      filters.resume_index = Math.max(0, Number(payload.resume_index ?? filters.resume_index ?? 0));
      filters.updated_at = nowStamp();
      session.answered_count = Object.values(answers).filter(Boolean).length;
      await this._persist();
      return { ok: true, resume_index: filters.resume_index, answered_count: Object.keys(answers).length };
    }

    async _recordPracticeAnswers(payload = {}, complete = false) {
      await this.init();
      const sessionId = payload.session_id || null;
      const session = sessionId ? this.state.sessions.find(s => s.id === sessionId) : null;
      if (session && session.completed_at && !complete) {
        throw new Error('This practice session is already finished');
      }
      const answers = Array.isArray(payload.answers) ? payload.answers : [];
      const stamp = nowStamp();
      const due1 = todayIso(1);
      const due3 = todayIso(3);
      const results = [];
      let score = 0;

      for (const ans of answers) {
        const qid = Number(ans.question_id);
        const q = this.questionById.get(qid);
        if (!q) continue;

        const submitted = String(ans.answer || '').trim();
        const correct = String(q.correct_answer || '').trim();
        const objective = q.question_type === 'multiple_choice' || q.question_type === 'true_false';
        const answerVerified = this._effectiveAnswerStatus(q) === 'verified';
        const isCorrect = answerVerified && objective && submitted && correct
          ? submitted.toLowerCase() === correct.toLowerCase()
          : null;

        let status;
        if (!answerVerified || !objective || !submitted) {
          status = 'uncertain';
        } else {
          status = isCorrect ? 'correct' : 'incorrect';
        }

        this.state.latestAttempts[String(qid)] = {
          question_id: qid,
          exam_session_id: sessionId,
          submitted_answer: submitted,
          is_correct: isCorrect === null ? null : (isCorrect ? 1 : 0),
          status,
          submitted_at: stamp,
        };

        if (status === 'correct') {
          for (const rev of this.state.revisionSchedule) {
            if (rev.question_id === qid && !rev.completed_at) {
              rev.completed_at = stamp;
            }
          }
        }
        if (isCorrect === true) score += 1;

        results.push({
          question_id: qid,
          submitted_answer: submitted,
          is_correct: isCorrect,
          status,
          answer_verified: answerVerified,
          correct_answer: answerVerified ? correct : null,
          explanation: answerVerified ? q.explanation : null,
        });

        if (status === 'incorrect' || status === 'uncertain') {
          for (const due of [due1, due3]) {
            const exists = this.state.revisionSchedule.some(
              r => r.question_id === qid && r.due_date === due && r.reason === status
            );
            if (!exists) {
              this.state.revisionSchedule.push({
                id: this.state.nextRevisionId++,
                question_id: qid,
                due_date: due,
                reason: status,
                completed_at: null,
              });
            }
          }
        }
      }

      if (session) {
        const filters = session.filters || (session.filters = {});
        const savedAnswers = filters.answers && typeof filters.answers === 'object'
          ? filters.answers
          : (filters.answers = {});
        for (const item of results) {
          savedAnswers[String(item.question_id)] = item.submitted_answer || '';
        }
        filters.resume_index = Math.max(0, Number(payload.resume_index ?? filters.resume_index ?? 0));
        filters.updated_at = stamp;
        session.completed_at = complete ? stamp : null;
        session.score = score;
        session.answered_count = results.length;
      }

      await this._persist();
      return { results, score, answered: results.length };
    }

    practiceEvaluate(payload) {
      return this._recordPracticeAnswers(payload, false);
    }

    practiceSubmit(payload) {
      return this._recordPracticeAnswers(payload, true);
    }

    async revision() {
      await this.init();
      const pending = this.state.revisionSchedule
        .filter(r => !r.completed_at)
        .sort((a, b) => {
          if (a.due_date !== b.due_date) return a.due_date.localeCompare(b.due_date);
          const ra = a.reason === 'incorrect' ? 0 : 1;
          const rb = b.reason === 'incorrect' ? 0 : 1;
          return ra - rb;
        });

      const items = [];
      for (const rev of pending) {
        const q = this.questionById.get(rev.question_id);
        if (!q) continue;
        items.push({
          ...this._decorateQuestion(q),
          revision_id: rev.id,
          due_date: rev.due_date,
          reason: rev.reason,
        });
      }
      return items;
    }

    _sortedTasks() {
      return this.state.plannerTasks.slice().sort((a, b) => {
        if (a.due_date !== b.due_date) return a.due_date.localeCompare(b.due_date);
        if (a.priority !== b.priority) return b.priority - a.priority;
        return a.id - b.id;
      });
    }

    async planner() {
      await this.init();
      return {
        tasks: this._sortedTasks(),
        preferences: this.state.settings.planner_preferences || {},
      };
    }

    async plannerGenerate(payload = {}) {
      await this.init();
      const days = Math.min(Math.max(parseInt(payload.days || 21, 10), 1), 90);
      const startIso = payload.start_date || todayIso();
      const startDate = parseLocalDate(startIso) || new Date();
      const hours = Math.min(Math.max(parseFloat(payload.hours_per_day || 2), 0.25), 16);

      this.state.plannerTasks = this.state.plannerTasks.filter(
        t => !(t.auto_generated && !t.completed)
      );

      const counts = new Map();
      for (const q of this.questions) {
        counts.set(q.subject_id, (counts.get(q.subject_id) || 0) + 1);
      }

      const subjectList = this.subjects.map(s => ({
        ...s,
        question_count: counts.get(s.id) || 0,
      }));
      const unfinished = subjectList.reduce((acc, s) => acc + s.question_count, 0) || 1;
      const schedule = [];
      for (const s of subjectList) {
        const reps = Math.min(Math.max(1, s.question_count), 100);
        for (let i = 0; i < reps; i++) schedule.push(s);
      }
      schedule.sort((a, b) => b.question_count - a.question_count);

      for (let index = 0; index < days; index++) {
        if (!schedule.length) break;
        const subject = schedule[Math.floor((index * schedule.length) / days) % schedule.length];
        const perSession = Math.max(5, Math.round(unfinished / days / Math.max(1, subjectList.length / 2)));
        const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + index);
        const due = formatIsoDate(d);

        this.state.plannerTasks.push({
          id: this.state.nextPlannerId++,
          subject_id: subject.id,
          subject_name: subject.name,
          subject_code: subject.code,
          title: `${subject.name}: practice ${perSession} questions`,
          details: `Adaptive baseline: ${hours.toFixed(1)} planned hours. Prioritize incorrect, uncertain, then unattempted questions.`,
          due_date: due,
          estimated_minutes: Math.round(hours * 60),
          priority: index < 7 ? 2 : 1,
          completed: false,
          completed_at: null,
          auto_generated: true,
        });

        if (index % 3 === 2) {
          this.state.plannerTasks.push({
            id: this.state.nextPlannerId++,
            subject_id: subject.id,
            subject_name: subject.name,
            subject_code: subject.code,
            title: `${subject.name}: spaced revision`,
            details: 'Review questions scheduled from uncertain or incorrect answers.',
            due_date: due,
            estimated_minutes: 30,
            priority: 3,
            completed: false,
            completed_at: null,
            auto_generated: true,
          });
        }
      }

      this.state.settings.planner_preferences = {
        days,
        hours_per_day: hours,
        start_date: formatIsoDate(startDate),
      };
      await this._persist();
      return { tasks: this._sortedTasks() };
    }

    async plannerToggle(taskId) {
      await this.init();
      const id = Number(taskId);
      const task = this.state.plannerTasks.find(t => t.id === id);
      if (task) {
        task.completed = !task.completed;
        task.completed_at = task.completed ? nowStamp() : null;
        await this._persist();
      }
      return { tasks: this._sortedTasks() };
    }

    async getSettings() {
      await this.init();
      return {
        exam_date: this.state.settings.exam_date || null,
        planner: this.state.settings.planner_preferences || {},
      };
    }

    async setExamDate(examDate) {
      await this.init();
      if (examDate && !parseLocalDate(examDate)) {
        throw new Error('Invalid date format');
      }
      this.state.settings.exam_date = examDate || null;
      await this._persist();
      return { ok: true };
    }

    async exportBackup() {
      await this.init();
      return JSON.stringify({
        app: 'StudyFlow',
        version: 2,
        exported_at: nowStamp(),
        state: this.state,
      }, null, 2);
    }

    async importBackup(rawJson) {
      await this.init();
      const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      const incoming = parsed && parsed.state ? parsed.state : parsed;
      if (!incoming || typeof incoming !== 'object') {
        throw new Error('Invalid backup file');
      }
      this.state = normalizeUserState(incoming);
      await this._persist();
      return { ok: true };
    }
  }

  global.StudyFlowEngine = new StudyFlowEngine();
})(window);
