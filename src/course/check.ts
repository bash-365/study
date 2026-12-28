// What makes a course file wrong. Every problem names its place and what to do.
import { unknownFields } from './fields';
import { links } from './markdown';
import { type Course, type Question, SCHEMA } from './types';

export const SKINS = ['air', 'aqua', 'dirt', 'neon', 'mint', 'plum', 'sunrise'];
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function check(input: unknown): string[] {
  const problems: string[] = [];
  const say = (where: string, what: string) => problems.push(`${where}: ${what}`);
  const course = input as Course;
  if (!course || typeof course !== 'object') return ['the course is not an object'];
  if (course.schema !== SCHEMA)
    return [`schema: must be "${SCHEMA}", not ${JSON.stringify(course.schema)}`];

  unknownFields(course, say);
  for (const key of ['id', 'title', 'summary', 'edition', 'checked'] as const) {
    if (typeof course[key] !== 'string' || !course[key].trim()) say(key, 'is missing');
  }
  if (!ID.test(course.id ?? '')) say('id', 'may hold letters, digits, dots and dashes');
  if (!/^\d{4}-\d\d-\d\d$/.test(course.checked ?? ''))
    say('checked', 'must be a day such as 2026-12-28');
  if (course.skin && !SKINS.includes(course.skin))
    say('skin', `must be one of ${SKINS.join(', ')}`);
  for (const key of ['topics', 'objectives', 'lessons', 'questions'] as const) {
    if (!Array.isArray(course[key]) || !course[key].length)
      say(key, 'must be a list with something in it');
  }
  if (problems.length) return problems;

  const ids = (name: string, list: { id: string }[] = []) => {
    const seen = new Set<string>();
    list.forEach((item, i) => {
      if (!ID.test(String(item.id ?? '')))
        say(`${name}[${i}]`, `has no usable id: ${JSON.stringify(item.id)}`);
      else if (seen.has(item.id)) say(`${name} ${item.id}`, 'is there twice');
      seen.add(item.id);
    });
    return seen;
  };
  const known = {
    topic: ids('topics', course.topics),
    objective: ids('objectives', course.objectives),
    lesson: ids('lessons', course.lessons),
    question: ids('questions', course.questions),
    concept: ids('concepts', course.concepts),
    passage: ids('passages', course.passages),
    exam: ids('exams', course.exams),
    lab: ids('labs', course.labs),
    track: ids('tracks', course.tracks),
    essay: ids('essays', course.essays),
  };
  const refer = (where: string, kind: keyof typeof known, id: string | undefined) => {
    if (!known[kind].has(id ?? ''))
      say(where, `names the ${kind} ${JSON.stringify(id)}, which does not exist`);
  };
  const need = (where: string, item: object, ...keys: string[]) => {
    for (const key of keys) {
      const value = (item as Record<string, unknown>)[key];
      if (typeof value !== 'string' || !value.trim()) say(where, `needs ${key}`);
    }
  };
  const text = (where: string, value: string | undefined, options = 0) => {
    if (!value) return;
    const found = links(value);
    for (const link of found.inside) {
      if (link.kind === 'option') {
        if (!(Number(link.id) >= 1 && Number(link.id) <= options))
          say(where, `mentions option ${link.id}, and there are ${options}`);
      } else refer(where, link.kind, link.id);
    }
    for (const url of found.outside) {
      if (!/^(https:|mailto:|#)/.test(url))
        say(where, `links to ${url}: use https, or [[lesson:id]] inside the course`);
    }
  };

  // These addresses stand in a page as they are, so `javascript:` must not get through.
  const outside = (where: string, list: { title?: string; url?: string }[] = []) => {
    for (const link of list) {
      if (!link.title) say(where, `has a link without a title: ${link.url}`);
      if (!/^https:\/\/[^\s"<>]+$/.test(link.url ?? ''))
        say(where, `links to ${link.url}: use https`);
    }
  };
  outside('links', course.links);
  outside('source', course.source ? [{ title: 'source', url: course.source }] : []);
  outside('feedback', course.feedback ? [{ title: 'feedback', url: course.feedback }] : []);
  text('start', course.start);
  text('notice', course.notice);

  for (const topic of course.topics) {
    need(`topic ${topic.id}`, topic, 'title');
    outside(`topic ${topic.id}`, topic.links);
    text(`topic ${topic.id}`, topic.about);
  }
  for (const objective of course.objectives) {
    const where = `objective ${objective.id}`;
    need(where, objective, 'title');
    refer(where, 'topic', objective.topic);
    if (objective.weight !== undefined && !(objective.weight >= 0))
      say(where, 'has a weight below 0');
    text(where, objective.method);
  }
  for (const lesson of course.lessons) {
    const where = `lesson ${lesson.id}`;
    need(where, lesson, 'title', 'body');
    refer(where, 'topic', lesson.topic);
    lesson.objectives?.forEach((id) => refer(where, 'objective', id));
    lesson.concepts?.forEach((id) => refer(where, 'concept', id));
    outside(where, lesson.references);
    if (/^# /m.test((lesson.body ?? '').replace(/^(```|~~~)[\s\S]*?^\1/gm, '')))
      say(where, 'has a heading of level 1: the title is that');
    text(where, lesson.body);
  }
  const asked = new Map<string, string>();
  for (const question of course.questions) {
    checkQuestion(question, say);
    const where = `question ${question.id}`;
    need(where, question, 'ask', 'why');
    refer(where, 'objective', question.objective);
    question.concepts?.forEach((id) => refer(where, 'concept', id));
    outside(where, question.references);
    question.options?.forEach((option) => text(where, option.text));
    if (question.passage) refer(where, 'passage', question.passage);
    const count = question.options?.length ?? 0;
    for (const value of [
      question.ask,
      question.why,
      question.note,
      ...(question.steps ?? []).map((step) => step.text),
    ])
      text(where, value, count);
    const same = `${question.passage ?? ''} ${question.ask}`.toLowerCase().replace(/\s+/g, ' ');
    const answers = (question.options ?? [])
      .map((option) => option.text)
      .sort()
      .join('|');
    const key = `${same}|${answers}`;
    if (asked.has(key)) say(where, `asks the same as question ${asked.get(key)}`);
    asked.set(key, question.id);
  }
  for (const concept of course.concepts ?? []) {
    const where = `concept ${concept.id}`;
    need(where, concept, 'title', 'summary');
    concept.related?.forEach((id) => refer(where, 'concept', id));
    concept.topics?.forEach((id) => refer(where, 'topic', id));
    outside(where, concept.references);
    text(where, concept.summary);
    text(where, concept.body);
  }
  for (const passage of course.passages ?? []) {
    need(`passage ${passage.id}`, passage, 'title', 'body');
    text(`passage ${passage.id}`, passage.body);
  }
  for (const track of course.tracks ?? []) {
    need(`track ${track.id}`, track, 'title', 'summary');
    track.lessons.forEach((id) => refer(`track ${track.id}`, 'lesson', id));
  }
  for (const lab of course.labs ?? []) {
    const where = `lab ${lab.id}`;
    need(where, lab, 'title', 'task');
    refer(where, 'objective', lab.objective);
    for (const value of [lab.task, lab.hint, lab.solution]) text(where, value);
  }
  for (const essay of course.essays ?? []) {
    const where = `essay ${essay.id}`;
    need(where, essay, 'title', 'task');
    refer(where, 'topic', essay.topic);
    if (!essay.rubric?.length) say(where, 'needs a rubric');
  }

  const topicOf = new Map(course.objectives.map((objective) => [objective.id, objective.topic]));
  for (const exam of course.exams ?? []) {
    const where = `exam ${exam.id}`;
    need(where, exam, 'title');
    text(where, exam.about);
    if (!exam.sections?.length) say(where, 'needs at least one section');
    for (const section of exam.sections ?? []) {
      if (!(section.minutes > 0)) say(where, `section "${section.title}" needs minutes`);
      for (const pick of section.pick) {
        if (pick.objective) refer(where, 'objective', pick.objective);
        else refer(where, 'topic', pick.topic);
        const there = course.questions.filter((q) =>
          pick.objective ? q.objective === pick.objective : topicOf.get(q.objective) === pick.topic
        ).length;
        if (there < pick.count)
          say(
            where,
            `wants ${pick.count} questions of ${pick.objective ?? pick.topic}, and there are ${there}`
          );
      }
    }
  }
  return problems;
}

function checkQuestion(question: Question, say: (where: string, what: string) => void) {
  const where = `question ${question.id}`;
  if (Boolean(question.options) === Boolean(question.accept))
    return say(where, 'needs either options or accept');
  if (question.accept) {
    if (!question.accept.length || question.accept.some((answer) => !answer.trim()))
      say(where, 'accept needs at least one answer, and no empty one');
    return;
  }
  const options = question.options!;
  const right = options.filter((option) => option.right).length;
  if (options.length < 2) say(where, 'needs two options or more');
  if (!right) say(where, 'has no right option');
  if (right === options.length) say(where, 'has only right options');
  if (new Set(options.map((option) => option.text)).size !== options.length)
    say(where, 'has the same option twice');
  if (
    right > 1 &&
    !new RegExp(
      `\\b(${right}|${['', 'one', 'two', 'three', 'four', 'five'][right] ?? right})\\b`,
      'i'
    ).test(question.ask)
  ) {
    say(where, `has ${right} right options, and does not say so in the question`);
  }
}
