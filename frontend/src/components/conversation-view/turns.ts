export interface ChatFile {
  /** Without the extension. */
  name: string;
  extension: string;
  /** Null until the message that carries it is accepted, and once the file is gone. */
  id: number | null;
  isGone: boolean;
}

export interface Question {
  type: "human" | "event";
  text: string;
}

/** A tool the agent used, with what it wrote before using it. */
export interface Step {
  /** Null when the history doesn't say. */
  toolName: string | null;
  words: string;
}

export interface Progress {
  /** The words in `answer` ended. Either a tool comes next, or this was the answer. */
  haveWordsEnded: boolean;
  /** Tokens were missed, so nothing is added to the words before the next ones start. */
  isCut: boolean;
}

/** A question with everything the agent did about it. */
export interface Turn {
  /** Tells a turn from the others in this tab. */
  key: number;
  question: Question | null;
  attachments: ChatFile[];
  steps: Step[];
  /** While the agent works, these may turn out to be the words before a tool. */
  answer: string;
  /** Null until the answer is saved. */
  answerId: number | null;
  files: ChatFile[];
  /** Why there is no answer, or only a part of it. */
  notice: string | null;
  /** Null once the turn is over. */
  progress: Progress | null;
}

let lastKey = 0;

export const createTurn = (turn: Partial<Turn>): Turn => ({
  key: ++lastKey,
  question: null,
  attachments: [],
  steps: [],
  answer: "",
  answerId: null,
  files: [],
  notice: null,
  progress: null,
  ...turn,
});

export const startTurn = (text: string, attachments: ChatFile[]): Turn =>
  createTurn({
    question: { type: "human", text },
    attachments,
    progress: { haveWordsEnded: false, isCut: false },
  });

export const isRunning = (turn: Turn | undefined): boolean => !!turn?.progress;

const INCOMPLETE = "This answer is incomplete: the agent ran into an error.";

/** A part of an answer stays, so what is said about it is that it isn't all. */
const noticeFor = (answer: string, notice: string): string => (answer ? INCOMPLETE : notice);

export const failTurn = (turn: Turn, notice: string): Turn => ({
  ...turn,
  notice: noticeFor(turn.answer, notice),
  progress: null,
});

export const cutTurn = (turn: Turn): Turn =>
  turn.progress ? { ...turn, progress: { ...turn.progress, isCut: true } } : turn;

/** Fills in what a dropped connection missed. The live steps know their tools, the saved ones don't. */
export function completeTurn(live: Turn, saved: Turn): Turn {
  const answer = saved.answer || live.answer;
  const steps = saved.steps.length === live.steps.length
    ? live.steps.map((step, index) => ({ ...step, words: saved.steps[index].words }))
    : saved.steps.length > live.steps.length ? saved.steps : live.steps;
  return {
    ...saved,
    key: live.key,
    steps,
    answer,
    notice: saved.notice && noticeFor(answer, saved.notice),
  };
}
