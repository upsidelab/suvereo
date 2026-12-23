import { useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { toast } from "sonner";
import { MessageFeedbackForm } from "@/components/message-feedback/message-feedback-form.tsx";
import { type Rating, RATINGS } from "@/components/message-feedback/ratings.ts";
import { Button } from "@/components/ui/button.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible.tsx";
import { CopyButton } from "@/components/util/copy-button.tsx";

export interface AnswerActionsProps {
  answer: string;
  answerId: number;
  /** Only the person who asked rates an answer. */
  canRate: boolean;
}

export function AnswerActions({ answer, answerId, canRate }: AnswerActionsProps) {
  const [isRatingOpen, setIsRatingOpen] = useState(false);
  const [rating, setRating] = useState<Rating | null>(null);

  const finishRating = (saved: Rating) => {
    setRating(saved);
    setIsRatingOpen(false);
    toast.success("Feedback sent");
  };

  return (
    <Collapsible open={isRatingOpen} onOpenChange={setIsRatingOpen}>
      <div className="flex items-center gap-1">
        <CopyButton label="Copy answer" getText={() => answer} />
        {canRate && (
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="group px-2.5 text-fg-secondary">
              {rating ? `You rated this: ${RATINGS[rating]}` : "Rate this answer"}
              <ChevronDownIcon className="group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        )}
      </div>
      <CollapsibleContent>
        <MessageFeedbackForm messageId={answerId} onSent={finishRating} />
      </CollapsibleContent>
    </Collapsible>
  );
}
