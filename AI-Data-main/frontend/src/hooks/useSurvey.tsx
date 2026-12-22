import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { ApiError, api, messageOf } from "../services/api";
import type { AssignedQuestion, Current, SessionView } from "../types";
import { isAnswered } from "../utils/text";

export type SaveState = { kind: "idle" | "saving" | "saved" | "offline" } | { kind: "error"; message: string };
interface Answer { text: string; seconds: number; revision: number; dirty: boolean }
type Answers = Record<string, Answer>;

interface Survey {
  session: SessionView;
  questions: AssignedQuestion[];
  answers: Answers;
  answeredCount: number;
  saveState: SaveState;
  setAnswer: (questionId: string, text: string) => void;
  addSecond: (questionId: string) => void;
  flush: () => Promise<boolean>;
  submit: () => Promise<void>;
}
const Context = createContext<Survey | null>(null);
export function useSurvey() {
  const value = use(Context);
  if (!value) throw new Error("useSurvey needs SurveyProvider");
  return value;
}

const draftKey = (sessionId: string) => `hv-draft-${sessionId}`;
function readDraft(sessionId: string): Answers {
  try {
    return JSON.parse(localStorage.getItem(draftKey(sessionId)) ?? "{}") as Answers;
  } catch {
    return {};
  }
}

/**
 * Keeps every answer in two places: this device right away, and the server moments later.
 * An answer stays marked "dirty" until the server confirms that exact text.
 */
export function SurveyProvider({ children, fallback }: { children: ReactNode; fallback: (error: string | null, retry: () => void) => ReactNode }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<SessionView | null>(null);
  const [questions, setQuestions] = useState<AssignedQuestion[]>([]);
  const [answers, setAnswersState] = useState<Answers>({});
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // The ref always has the newest answers, including between renders.
  const latest = useRef<Answers>({});
  const sessionId = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const retryDelay = useRef(2000);
  const running = useRef<Promise<boolean> | null>(null);

  const update = useCallback((questionId: string, change: Partial<Answer>) => {
    latest.current = { ...latest.current, [questionId]: { ...latest.current[questionId]!, ...change } };
    setAnswersState(latest.current);
    try {
      localStorage.setItem(draftKey(sessionId.current), JSON.stringify(latest.current));
    } catch {
      // Storage can be full or blocked. The server copy still works.
    }
  }, []);

  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    if (running.current) return running.current;
    const run = async () => {
      for (;;) {
        const entry = Object.entries(latest.current).find(([, a]) => a.dirty);
        if (!entry) return true;
        const [questionId, answer] = entry;
        setSaveState({ kind: "saving" });
        const revision = answer.revision + 1;
        try {
          await api("/responses/save", {
            body: { sessionId: sessionId.current, questionId, responseText: answer.text, responseTimeSeconds: answer.seconds, revision },
          });
          update(questionId, { revision, dirty: latest.current[questionId]!.text !== answer.text });
          retryDelay.current = 2000;
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
          if (error.code === "STALE_REVISION") {
            // The server has a later number, for example after a lost reply. Catch up and send what is on screen.
            const d = error.details as { revision: number; responseText: string };
            update(questionId, { revision: d.revision, dirty: latest.current[questionId]!.text !== d.responseText });
            continue;
          }
          if (error.code === "ALREADY_SUBMITTED") {
            navigate("/thank-you", { replace: true });
            return false;
          }
          if (error.temporary) {
            setSaveState({ kind: "offline" });
            timer.current = setTimeout(() => void flushRef.current(), retryDelay.current);
            retryDelay.current = Math.min(retryDelay.current * 2, 30_000);
          } else {
            setSaveState({ kind: "error", message: error.message });
          }
          return false;
        }
      }
    };
    running.current = run()
      .then((ok) => (ok && setSaveState({ kind: "saved" }), ok))
      .finally(() => { running.current = null; });
    return running.current;
  }, [navigate, update]);
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    let active = true;
    setLoadError(null);
    (async () => {
      const current = await api<Current>("/participants/current");
      if (!active) return;
      if (!current.session) return void navigate("/consent", { replace: true });
      if (current.session.status === "completed") return void navigate("/thank-you", { replace: true });
      const data = await api<{ session: SessionView; questions: AssignedQuestion[] }>(`/sessions/${current.session.sessionId}/questions`);
      if (!active) return;
      sessionId.current = data.session.sessionId;
      const draft = readDraft(data.session.sessionId);
      const merged: Answers = {};
      for (const q of data.questions) {
        const local = draft[q.questionId];
        const unsent = Boolean(local?.dirty && local.text !== q.responseText);
        merged[q.questionId] = {
          text: unsent ? local!.text : q.responseText,
          seconds: Math.max(q.responseTimeSeconds, local?.seconds ?? 0),
          revision: q.revision,
          dirty: unsent,
        };
      }
      latest.current = merged;
      setAnswersState(merged);
      setQuestions(data.questions);
      setSession(data.session);
      if (Object.values(merged).some((a) => a.dirty)) void flushRef.current();
    })().catch((e) => active && setLoadError(messageOf(e)));
    return () => { active = false; };
  }, [navigate, attempt]);

  useEffect(() => {
    const online = () => void flushRef.current();
    // A last try while the page closes, numbered above any save still on its way. The device copy covers the case where it does not arrive.
    const leaving = () => {
      for (const [questionId, a] of Object.entries(latest.current)) {
        if (!a.dirty) continue;
        void api("/responses/save", {
          keepalive: true,
          body: { sessionId: sessionId.current, questionId, responseText: a.text, responseTimeSeconds: a.seconds, revision: a.revision + 2 },
        }).catch(() => {});
      }
    };
    window.addEventListener("online", online);
    window.addEventListener("pagehide", leaving);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("pagehide", leaving);
      clearTimeout(timer.current);
    };
  }, []);

  const setAnswer = useCallback((questionId: string, text: string) => {
    update(questionId, { text, dirty: true });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), 800);
  }, [update]);

  const addSecond = useCallback((questionId: string) => {
    const a = latest.current[questionId];
    if (a) latest.current = { ...latest.current, [questionId]: { ...a, seconds: a.seconds + 1 } };
  }, []);

  const submit = useCallback(async () => {
    // Everything typed must be on the server before the session is closed.
    if (!(await flushRef.current())) throw new ApiError(0, "UNSAVED", "");
    await api(`/sessions/${sessionId.current}/submit`, { method: "POST" });
    localStorage.removeItem(draftKey(sessionId.current));
    navigate("/thank-you", { replace: true });
  }, [navigate]);

  const value = useMemo<Survey | null>(
    () => session && {
      session, questions, answers, saveState, setAnswer, addSecond, flush, submit,
      answeredCount: Object.values(answers).filter((a) => isAnswered(a.text)).length,
    },
    [session, questions, answers, saveState, setAnswer, addSecond, flush, submit],
  );
  if (!value) return fallback(loadError, () => setAttempt((a) => a + 1));
  return <Context value={value}>{children}</Context>;
}
