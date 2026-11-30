import type { Candidate, MatchResult } from '../types/match';
import type { UwCourse } from '../types/request';

// A stand-in for backend/app/matching, so the screens can be built and demoed before the backend
// endpoints exist. It looks for each UW course's core topics in the syllabus with keywords. It is
// NOT the real matcher and its numbers mean nothing; it only produces valid, believable
// `MatchResult`s. Delete it once the screens use the real API.

/** Titles and credits from backend/app/matching/catalog/data/comp_sci.json (title case here). */
export const MOCK_CATALOG: Record<string, UwCourse> = Object.fromEntries(
  (
    [
      ['COMP SCI 200', 'Programming I', [], 3],
      ['COMP SCI 240', 'Introduction to Discrete Mathematics', ['MATH 240'], 3],
      ['COMP SCI 300', 'Programming II', [], 3],
      ['COMP SCI 354', 'Machine Organization and Programming', ['E C E 354'], 3],
      ['COMP SCI 400', 'Programming III', [], 3],
      ['COMP SCI 540', 'Introduction to Artificial Intelligence', [], 3],
      ['COMP SCI 577', 'Introduction to Algorithms', [], 4],
    ] as const
  ).map(([id, title, cross, credits]) => [
    id,
    { id, title, cross_listed_ids: [...cross], min_credits: credits, max_credits: credits },
  ]),
);

/** Each UW course's core topics: the outcome as the UW course states it, and words that show it. */
const TOPICS: Record<string, { outcome: string; terms: string[] }[]> = {
  'COMP SCI 200': [
    { outcome: 'Variables, expressions and types', terms: ['variable', 'expression', 'data type'] },
    { outcome: 'Conditionals and loops', terms: ['loop', 'conditional', 'if statement', 'while', 'control flow'] },
    { outcome: 'Writing and calling methods', terms: ['method', 'function'] },
    { outcome: 'Arrays', terms: ['array'] },
    { outcome: 'Reading input and files', terms: ['input', 'file'] },
  ],
  'COMP SCI 300': [
    { outcome: 'Object-oriented design with classes and interfaces', terms: ['class', 'object', 'inheritance', 'interface'] },
    { outcome: 'Recursion', terms: ['recursion', 'recursive'] },
    { outcome: 'Linked lists, stacks and queues', terms: ['linked list', 'stack', 'queue'] },
    { outcome: 'Binary search trees', terms: ['binary search tree', 'bst'] },
    { outcome: 'Sorting and Big-O analysis', terms: ['sort', 'big-o', 'complexity'] },
    { outcome: 'Testing your own code', terms: ['test'] },
  ],
  'COMP SCI 400': [
    { outcome: 'Balanced search trees', terms: ['balanced', 'red-black', 'avl', 'b-tree'] },
    { outcome: 'Hashing and hash tables', terms: ['hash'] },
    { outcome: 'Graphs and graph algorithms', terms: ['graph', 'bfs', 'dfs'] },
    { outcome: 'Heaps and priority queues', terms: ['heap', 'priority queue'] },
    { outcome: 'Shortest-path algorithms', terms: ['shortest path', 'dijkstra'] },
    { outcome: 'Team software project with version control', terms: ['team project', 'version control', 'git'] },
  ],
  'COMP SCI 240': [
    { outcome: 'Propositional and predicate logic', terms: ['logic', 'propositional', 'predicate'] },
    { outcome: 'Proofs, including induction', terms: ['proof', 'induction'] },
    { outcome: 'Sets, relations and functions', terms: ['set', 'relation'] },
    { outcome: 'Counting and combinatorics', terms: ['counting', 'combinator', 'permutation'] },
    { outcome: 'Discrete probability', terms: ['probability'] },
  ],
  'COMP SCI 354': [
    { outcome: 'Programming in C with pointers', terms: ['pointer', 'c programming', 'in c'] },
    { outcome: 'Assembly language', terms: ['assembly', 'x86'] },
    { outcome: 'Data representation in binary', terms: ['binary', "two's complement", 'floating point'] },
    { outcome: 'Memory hierarchy and caches', terms: ['cache', 'memory hierarchy'] },
    { outcome: 'Linking and loading', terms: ['linking', 'linker'] },
  ],
  'COMP SCI 540': [
    { outcome: 'Search, including heuristic search', terms: ['search', 'a*', 'heuristic'] },
    { outcome: 'Machine learning basics', terms: ['machine learning', 'neural', 'classification'] },
    { outcome: 'Probabilistic reasoning', terms: ['bayes', 'probabilistic'] },
    { outcome: 'Game playing', terms: ['minimax', 'game'] },
  ],
  'COMP SCI 577': [
    { outcome: 'Greedy and divide-and-conquer algorithms', terms: ['greedy', 'divide and conquer'] },
    { outcome: 'Dynamic programming', terms: ['dynamic programming'] },
    { outcome: 'Network flow', terms: ['network flow', 'max flow'] },
    { outcome: 'NP-completeness and reductions', terms: ['np-complete', 'reduction'] },
    { outcome: 'Analyzing running time with recurrences', terms: ['recurrence', 'asymptotic'] },
  ],
};

/** "Binary search trees" → "binary search trees" inside a sentence; "NP-completeness" stays. */
const inSentence = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const MIN_CONFIDENCE = 0.3; // as in backend/app/matching/schema.py
const EQUIVALENT_AT = 0.75;

function hasTerm(text: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z])${escaped}`, 'i').test(text);
}

/** Syllabus lines without list numbering, so matched outcomes quote the syllabus. */
function syllabusLines(text: string) {
  return text
    .split('\n')
    .map((l) => l.replace(/^\s*(\d+[.)]|[-*•])\s*/, '').trim())
    .filter((l) => l.length > 3);
}

export function mockMatch(syllabus: string): MatchResult {
  const lines = syllabusLines(syllabus);
  const base = { retrieved_course_ids: Object.keys(TOPICS).slice(0, 5), model: 'mock (frontend)' };

  // Text that tries to instruct the model: the real module flags it and staff review by hand.
  if (/ignore (all )?(previous|prior) (rules|instructions)/i.test(syllabus)) {
    return {
      ...base,
      extracted_outcomes: [],
      candidates: [],
      recommendation: 'insufficient_info',
      missing_information: [],
      needs_manual_review: true,
      review_reasons: ['The syllabus contains text that tries to give the AI instructions. The AI output was not used.'],
    };
  }

  if (syllabus.trim().length < 150 || lines.length < 3) {
    return {
      ...base,
      extracted_outcomes: lines.slice(0, 3),
      candidates: [],
      recommendation: 'insufficient_info',
      missing_information: ['learning outcomes or weekly topics', 'the main textbook or programming language'],
      needs_manual_review: false,
      review_reasons: [],
    };
  }

  const candidates: Candidate[] = Object.entries(TOPICS)
    .map(([id, topics]) => {
      const matched = topics.filter((t) => t.terms.some((term) => hasTerm(syllabus, term)));
      const quotes = lines.filter((l) => matched.some((t) => t.terms.some((term) => hasTerm(l, term))));
      const missing = topics.filter((t) => !matched.includes(t)).map((t) => t.outcome);
      const confidence = Math.round(Math.min(0.95, (matched.length / topics.length) * 0.95 + 0.04) * 100) / 100;
      const title = MOCK_CATALOG[id]?.title ?? id;
      return {
        uw_course_id: id,
        confidence,
        matched_outcomes: [...new Set(quotes)].slice(0, 4),
        missing_outcomes: missing,
        rationale:
          `The syllabus covers ${matched.length} of the ${topics.length} core topics of ${title}` +
          (matched.length ? ` (${matched.map((t) => inSentence(t.outcome)).join('; ')}).` : '.') +
          (missing.length ? ` Not found: ${missing.map(inSentence).join('; ')}.` : ''),
      };
    })
    .filter((c) => c.confidence >= MIN_CONFIDENCE)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);

  const top = candidates[0];
  return {
    ...base,
    extracted_outcomes: lines.slice(0, 8),
    candidates,
    recommendation: !top ? 'no_match' : top.confidence >= EQUIVALENT_AT ? 'equivalent' : 'elective_credit',
    missing_information: [],
    needs_manual_review: false,
    review_reasons: [],
  };
}
