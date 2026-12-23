import { ReactNode, Ref } from "react";
import { Button } from "@/components/ui/button.tsx";
import { Logo } from "@/components/util/logo.tsx";
import { useDocumentTitle } from "@/lib/document-title.ts";
import { DOCS_URL } from "@/lib/links.ts";
import { Account } from "@/lib/types.ts";
import { useSignOut } from "@/lib/use-sign-out.ts";
import { cn } from "@/lib/utils.ts";
import baseUrl from "@/assets/auth/auth-base.avif";
import glowUrl from "@/assets/auth/auth-glow.avif";

// The light in the picture is a mask over the brand colour, so an instance's own brand recolours it.
function ImagePanel() {
  return (
    <div
      data-theme="dark"
      className="relative m-3 mr-0 hidden flex-col justify-between overflow-hidden rounded-hero bg-surface-canvas bg-cover bg-center p-10 lg:flex"
      style={{ backgroundImage: `url("${baseUrl}")` }}
    >
      <div
        className="absolute inset-0 bg-brand-solid mix-blend-screen [mask-position:center] [mask-size:cover]"
        style={{ maskImage: `url("${glowUrl}")`, WebkitMaskImage: `url("${glowUrl}")` }}
      />
      <Logo className="relative self-start" />
      <div className="relative flex flex-col gap-1.5">
        <p className="text-title font-semibold text-fg-primary">Your team's agents, answering from your own content.</p>
        <p className="text-small text-fg-secondary">Suvereo · open source, self-hosted</p>
      </div>
    </div>
  );
}

function SignedInAs({ email }: { email: string }) {
  const signOut = useSignOut();

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span title={email} className="truncate text-small text-fg-tertiary">
        <span className="max-sm:sr-only">Signed in as </span>
        {email}
      </span>
      <Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button>
    </div>
  );
}

export interface AuthLayoutProps {
  /** `split` puts the form beside the product picture, `centered` on a card. */
  variant: "split" | "centered";
  account?: Account;
  /** Off in a pop-up, where the docs would open behind the page that started it. */
  showsDocsLink?: boolean;
  children: ReactNode;
}

// The sign-in window of an integration is 600 pixels wide, a little narrower than `sm`.
export function AuthLayout({ variant, account, showsDocsLink = true, children }: AuthLayoutProps) {
  const isSplit = variant === "split";

  return (
    <div className={cn("min-h-svh", isSplit ? "grid bg-surface-panel lg:grid-cols-2" : "bg-surface-canvas")}>
      {isSplit && <ImagePanel />}
      <div className="flex min-h-svh min-w-0 flex-col px-4 py-6 min-[600px]:px-8">
        <header className="flex h-9 shrink-0 items-center justify-between gap-4">
          <Logo className={cn(isSplit && "lg:hidden")} />
          {account && <SignedInAs email={account.email} />}
        </header>
        <main className={cn("flex flex-1 flex-col items-center", isSplit ? "justify-center py-8" : "pb-12 pt-6 min-[600px]:pt-24")}>
          <div
            className={cn(
              "flex w-full flex-col gap-6",
              isSplit
                ? "max-w-[400px]"
                : "max-w-[440px] rounded-hero bg-surface-panel p-6 shadow-overlay ring-1 ring-inset ring-line-hairline min-[600px]:p-10",
            )}
          >
            {children}
          </div>
        </main>
        {showsDocsLink && (
          <footer className="flex shrink-0 justify-center">
            <a
              href={DOCS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="-my-2 rounded-nav py-2 text-small text-fg-tertiary transition-colors duration-fast hover:text-fg-primary focus-ring"
            >
              Help & docs
            </a>
          </footer>
        )}
      </div>
    </div>
  );
}

export interface AuthHeadingProps {
  title: string;
  titleRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}

export function AuthHeading({ title, titleRef, children }: AuthHeadingProps) {
  useDocumentTitle(title);

  return (
    <div className="flex flex-col gap-2 text-body text-fg-secondary">
      <h1 ref={titleRef} tabIndex={-1} className="font-display text-page text-fg-primary outline-none min-[600px]:text-display">
        {title}
      </h1>
      {children}
    </div>
  );
}
