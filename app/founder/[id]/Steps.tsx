"use client";

import { useCallback, useEffect, useState } from "react";
import type { LovableBuild } from "@/app/lib/landing-store";

const BUTTON = "bg-black text-white text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-40";
const LINK = "text-sm font-semibold underline";

const STATUS: Record<LovableBuild["status"], string> = {
  not_started: "Not started",
  not_connected: "Lovable is not connected on this computer",
  unknown: "Lovable did not confirm the build",
  building: "Lovable is building your site",
  ready: "Ready. Check how it looks, then publish",
  needs_help: "Needs a fix in Lovable",
  publishing: "Publishing",
  published: "Live",
  failed: "Could not start",
};

export function SiteStep({ id }: { id: string }) {
  const [build, setBuild] = useState<LovableBuild | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = build?.status;
  const polling = !status || status === "building" || status === "publishing" || status === "needs_help";

  const refresh = useCallback(async () => {
    const res = await fetch(`/founder/${id}/build`);
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as LovableBuild;
  }, [id]);

  useEffect(() => {
    if (!polling) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      try {
        const next = await refresh();
        if (!stopped) setBuild(next);
      } catch {
        if (!stopped) setError("The build status couldn't be refreshed. Retrying.");
      }
      if (!stopped) timer = setTimeout(tick, 8000);
    }
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [polling, refresh]);

  async function act(action: "start" | "retry" | "publish") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/founder/${id}/build`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBuild(data);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "That didn't work. Try again.");
    }
    setBusy(false);
  }

  return (
    <div className="mt-2" aria-live="polite">
      <p className="text-sm">{status ? STATUS[status] : "Checking…"}</p>
      {build?.problems?.map((p) => <p key={p} className="text-sm text-red-700 mt-1">{p}</p>)}
      {(error || build?.error) && <p className="text-sm text-red-700 mt-1">{error || build?.error}</p>}
      {build?.screenshotUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- Lovable's host, not known ahead
        <img src={build.screenshotUrl} alt="First screen of your new site" referrerPolicy="no-referrer" className="mt-3 w-full rounded-lg border border-gray-200" />
      )}
      <div className="flex flex-wrap items-center gap-4 mt-3">
        {status === "not_connected" && <a href="/lovable/connect" target="_blank" className={LINK}>Connect Lovable</a>}
        {(status === "not_started" || status === "not_connected" || status === "failed") && (
          <button onClick={() => act("start")} disabled={busy} className={BUTTON}>Build my site</button>
        )}
        {status === "unknown" && (
          <>
            <a href="https://lovable.dev/dashboard" target="_blank" rel="noopener noreferrer" className={LINK}>Check Lovable first</a>
            <button onClick={() => act("retry")} disabled={busy} className={BUTTON}>No project there: build again</button>
          </>
        )}
        {build?.previewUrl && <a href={build.previewUrl} target="_blank" rel="noopener noreferrer" className={LINK}>Preview (Lovable login)</a>}
        {build?.editorUrl && <a href={build.editorUrl} target="_blank" rel="noopener noreferrer" className={LINK}>Edit in Lovable</a>}
        {status === "ready" && <button onClick={() => act("publish")} disabled={busy} className={BUTTON}>Publish my site</button>}
        {status === "published" && build?.publishedUrl && (
          <a href={build.publishedUrl} target="_blank" rel="noopener noreferrer" className={BUTTON}>Open my live site</a>
        )}
      </div>
    </div>
  );
}

export function CreemStep({ token }: { token: string }) {
  const [note, setNote] = useState("");

  async function connect() {
    // Opened first: browsers block pop-ups that don't come straight from a click.
    const popup = window.open("https://creem.io/claim", "creem", "popup,width=520,height=760");
    try {
      await navigator.clipboard.writeText(token);
      setNote("Your token is copied. Sign up or log in, then paste it in the Creem window.");
    } catch {
      setNote("Copy the token below and paste it in the Creem window.");
    }
    if (!popup) setNote("Your browser blocked the window. Allow pop-ups and press again.");
  }

  return (
    <div className="mt-3">
      <button onClick={connect} className={BUTTON}>Connect my Creem account</button>
      {note && <p role="status" className="text-sm mt-2">{note}</p>}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold">Show token</summary>
        <p className="mt-2 text-gray-600">Whoever has this token can take the store. Don&apos;t share it.</p>
        <code className="block mt-2 p-3 bg-gray-100 rounded-lg break-all">{token}</code>
      </details>
      <a href="https://creem.io/dashboard" target="_blank" rel="noopener noreferrer" className={`inline-block mt-3 ${LINK}`}>
        Connected already? Open my Creem dashboard
      </a>
    </div>
  );
}
