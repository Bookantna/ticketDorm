import { Link, isRouteErrorResponse, useRouteError } from "react-router";
import { ArrowLeftIcon } from "@phosphor-icons/react";
import { ButtonLink, Logo } from "../components/ui";

function Frame({ code, title, body, inApp }: { code: string; title: string; body: string; inApp?: boolean }) {
  const content = (
    <div className="mx-auto flex max-w-xl flex-col items-start py-24">
      <p className="font-mono text-[13px] text-muted">{code}</p>
      <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.04em] text-balance sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted text-pretty">{body}</p>
      <ButtonLink to={inApp ? "/app" : "/"} className="mt-8" variant="primary" icon={<ArrowLeftIcon className="size-4" />}>
        {inApp ? "Back to overview" : "Back home"}
      </ButtonLink>
    </div>
  );
  if (inApp) return content;
  return (
    <div className="grain min-h-dvh px-6">
      <header className="mx-auto flex h-20 max-w-6xl items-center">
        <Link to="/" aria-label="TicketDorm home">
          <Logo />
        </Link>
      </header>
      <main>{content}</main>
    </div>
  );
}

export function NotFound({ inApp }: { inApp?: boolean }) {
  return (
    <Frame
      inApp={inApp}
      code="404"
      title="This room doesn't exist."
      body="The page you're after moved out, or was never here. Check the address, or head back and try from there."
    />
  );
}

export function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  return (
    <Frame
      code="Error"
      title="Something broke on our side."
      body="We hit an unexpected problem loading this page. Reloading usually fixes it. If it keeps happening, let the dorm office know."
    />
  );
}
