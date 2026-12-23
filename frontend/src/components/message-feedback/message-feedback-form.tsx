import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Spinner } from "@/components/util/spinner.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { type Rating, RATING_VALUES, RATINGS } from "./ratings.ts";

const api = new ApiClient(authenticationProviderInstance);

export interface MessageFeedbackFormProps {
  messageId: number;
  onSent: (rating: Rating) => void;
}

export function MessageFeedbackForm({ messageId, onSent }: MessageFeedbackFormProps) {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [rating, setRating] = useState<Rating | null>(null);
  const [feedback, setFeedback] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  // Under the last answer it would open behind the composer.
  useEffect(() => {
    formRef.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const isComplete = rating !== null && feedback.trim() !== "";

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!rating) return;
    setIsSending(true);
    setHasFailed(false);
    try {
      await api.conversations().updateMessageFeedback(messageId, { rating, feedback: feedback.trim() });
      onSent(rating);
    } catch {
      setHasFailed(true);
      setIsSending(false);
    }
  };

  return (
    <form ref={formRef} onSubmit={send} className="mt-2 scroll-mb-4 space-y-4 rounded-card border border-line-control p-4">
      <fieldset>
        <legend className="text-small font-medium text-fg-primary">How good is this answer?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {RATING_VALUES.map((value) => (
            <label
              key={value}
              className="relative flex h-control-sm cursor-pointer items-center rounded-nav border border-line-control px-3 text-small font-medium text-fg-secondary transition-colors duration-fast hover:bg-surface-hover has-[:checked]:border-brand-solid has-[:checked]:bg-brand-subtle has-[:checked]:text-brand-on-subtle has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                name={`${id}-rating`}
                required
                className="absolute inset-0 cursor-pointer opacity-0"
                checked={rating === value}
                onChange={() => setRating(value)}
              />
              {RATINGS[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor={`${id}-comment`}>Comment</Label>
        <Textarea
          id={`${id}-comment`}
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
        />
      </div>
      {hasFailed && <Alert status="danger">Your feedback wasn't sent. Try again.</Alert>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" disabled={isSending || !isComplete}>
          {isSending && <Spinner />}
          Send feedback
        </Button>
        {!isComplete && <p className="text-small text-fg-tertiary">Give both a rating and a comment.</p>}
      </div>
    </form>
  );
}
