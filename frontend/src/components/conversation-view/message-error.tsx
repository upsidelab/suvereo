export interface MessageErrorProps {
  text: string;
}

export function MessageError({ text }: MessageErrorProps) {
  return (
    <div className="text-status-danger-text text-center">{text}</div>
  );
}
